using BarberShop.Application.DTOs;
using BarberShop.Application.Interfaces;
using BarberShop.Domain.Common;
using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;
using BarberShop.Domain.Interfaces;
using Microsoft.Extensions.Logging;
namespace BarberShop.Application.Services;

public class AppointmentService(
    IAppointmentRepository appointmentRepo,
    IBarberRepository barberRepo,
    IUserRepository userRepo,
    IWhatsAppService whatsApp,
    IRepository<ClientProfile> clientProfileRepo,
    INotificationService notificationService,
    IRepository<BookingUpsell> upsellRepo,
    IRepository<Product> productRepo,
    IRepository<AppointmentUpsellItem> upsellItemRepo,
    IRepository<Professional> professionalRepo,
    IRepository<ProfessionalServiceCommission> serviceCommissionRepo,
    IRepository<ProfessionalDisabledService> disabledServiceRepo,
    IRepository<ClientLoyaltySubscription> loyaltySubscriptionRepo,
    IRepository<LoyaltyPlan> loyaltyPlanRepo,
    IRepository<LoyaltyPlanService> loyaltyPlanServiceRepo,
    IRepository<DayOff> dayOffRepo,
    IRepository<ScheduleBlock> scheduleBlockRepo,
    IRepository<BarberStaffMembership> staffMembershipRepo,
    IRepository<AppointmentEvent> appointmentEventRepo,
    IOperationalJourneyRepository operationalJourneyRepo,
    IUnitOfWork unitOfWork,
    ILogger<AppointmentService> logger) : IAppointmentService
{
    // Log (nível certo) + rollback + mensagem amigável, sem vazar detalhe de infra pro cliente.
    // Usado nos catches genéricos de todas as transações Serializable do arquivo.
    // Log estruturado (nunca em texto livre só) + rollback + mensagem amigável ao cliente.
    // Campos deliberadamente NÃO logados: qualquer coisa financeira sensível, token, senha,
    // connection string — só identificadores (Guid) e metadados técnicos da falha em si.
    private async Task<InvalidOperationException> HandleTransactionFailureAsync(
        Exception ex, ITransactionScope transaction, string operacao, string mensagemAmigavel, CancellationToken ct,
        Guid? appointmentId = null, Guid? barberProfileId = null, Guid? professionalId = null)
    {
        var sqlState = unitOfWork.GetSqlState(ex);
        var isConcurrencyConflict = unitOfWork.IsConcurrencyConflict(ex);

        // Conflito de concorrência esperado (a proteção lógica ou o próprio Postgres pegaram uma
        // corrida real) é Warning — faz parte da operação normal do sistema sob carga. Qualquer
        // outra falha dentro da transação é Error — não deveria acontecer e merece investigação.
        if (isConcurrencyConflict)
            logger.LogWarning(ex,
                "Conflito de concorrência em {Operacao} (rollback executado) — AppointmentId={AppointmentId} BarberProfileId={BarberProfileId} ProfessionalId={ProfessionalId} SqlState={SqlState}",
                operacao, appointmentId, barberProfileId, professionalId, sqlState);
        else
            logger.LogError(ex,
                "Falha inesperada em {Operacao} (rollback executado) — AppointmentId={AppointmentId} BarberProfileId={BarberProfileId} ProfessionalId={ProfessionalId} SqlState={SqlState}",
                operacao, appointmentId, barberProfileId, professionalId, sqlState);

        await transaction.RollbackAsync(ct);
        return new InvalidOperationException(mensagemAmigavel);
    }

    private async Task<decimal> ResolveServiceCommissionPercentAsync(Guid professionalId, Guid serviceId, decimal fallbackPercent, CancellationToken ct)
    {
        var overrides = await serviceCommissionRepo.FindAsync(o => o.ProfessionalId == professionalId && o.ServiceId == serviceId, ct);
        return overrides.FirstOrDefault()?.ServiceCommissionPercent ?? fallbackPercent;
    }

    private async Task RecordProfessionalFinancialSplitAsync(Appointment appointment, BarberProfile barber, Professional professional, PaymentReceivedBy paymentReceivedBy, CancellationToken ct)
    {
        var service = barber.Services.FirstOrDefault(s => s.Id == appointment.ServiceId);
        // Inclui itens vendidos no balcão (PDV) E upsells escolhidos no momento do agendamento —
        // ambos precisam entrar no repasse/comissão do profissional, não só a venda PDV.
        var allExtraItems = (await upsellItemRepo.FindAsync(i => i.AppointmentId == appointment.Id, ct)).ToList();
        var extraServiceItems = allExtraItems.Where(i => i.ItemType == UpsellItemType.Service).ToList();
        var productItems = allExtraItems.Where(i => i.ItemType == UpsellItemType.Product).ToList();

        var mainPercent = await ResolveServiceCommissionPercentAsync(professional.Id, appointment.ServiceId, professional.ServiceCommissionPercent, ct);
        var professionalAmount = Math.Round((service?.Price ?? 0) * (mainPercent / 100m), 2);
        var serviceRevenue = service?.Price ?? 0;

        foreach (var item in extraServiceItems)
        {
            var itemPercent = item.ServiceId.HasValue
                ? await ResolveServiceCommissionPercentAsync(professional.Id, item.ServiceId.Value, professional.ServiceCommissionPercent, ct)
                : professional.ServiceCommissionPercent;
            professionalAmount += Math.Round(item.FinalPrice * (itemPercent / 100m), 2);
            serviceRevenue += item.FinalPrice;
        }

        var productRevenue = productItems.Sum(i => i.FinalPrice);
        var productCommissionAmount = Math.Round(productRevenue * (professional.ProductCommissionPercent / 100m), 2);
        professionalAmount += productCommissionAmount;

        // Desconto de cupom aplicado no agendamento reduz o valor efetivamente cobrado do cliente —
        // o profissional não pode receber comissão sobre a parte que a barbearia nunca recebeu.
        if (appointment.DiscountAmount > 0)
        {
            professionalAmount -= Math.Round(appointment.DiscountAmount * (mainPercent / 100m), 2);
            serviceRevenue -= appointment.DiscountAmount;
        }

        var totalRevenue = serviceRevenue + productRevenue;
        var shopAmount = totalRevenue - professionalAmount;

        appointment.RecordFinancialSplit(mainPercent, shopAmount, professionalAmount, paymentReceivedBy);
    }

    public async Task<AppointmentDto> CreateAsync(Guid clientUserId, CreateAppointmentDto dto, CancellationToken ct = default)
    {
        var clientUser = await userRepo.GetByIdAsync(clientUserId, ct)
            ?? throw new KeyNotFoundException("Cliente não encontrado.");

        var barber = await barberRepo.GetWithDetailsAsync(dto.BarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == dto.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        var scheduledUtc = DateTime.SpecifyKind(dto.ScheduledAt, DateTimeKind.Utc);
        var endTime = scheduledUtc.AddMinutes(service.DurationMinutes);
        var dayOfWeek = (DayOfWeekEnum)scheduledUtc.DayOfWeek;

        var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUserId, ct);
        var clientProfile = profiles.FirstOrDefault()
            ?? throw new InvalidOperationException("Perfil de cliente não encontrado.");

        // Valida a assinatura de fidelidade ANTES de criar o agendamento — se validar depois
        // (como o cupom faz), um erro aqui deixaria pra trás um agendamento já persistido sem
        // desconto nenhum vinculado, cobrando o cliente por engano. Consumo real (ConsumeCut)
        // só acontece depois que o agendamento existe, mas a elegibilidade já está garantida.
        ClientLoyaltySubscription? loyaltySubscription = null;
        if (dto.LoyaltySubscriptionId.HasValue)
        {
            loyaltySubscription = await loyaltySubscriptionRepo.GetByIdAsync(dto.LoyaltySubscriptionId.Value, ct);
            if (loyaltySubscription == null || loyaltySubscription.ClientProfileId != clientProfile.Id ||
                loyaltySubscription.BarberProfileId != dto.BarberProfileId || loyaltySubscription.Status != LoyaltySubscriptionStatus.Active)
                throw new InvalidOperationException("Assinatura de fidelidade inválida ou inativa.");

            loyaltySubscription.RenewPeriodIfNeeded();

            var loyaltyPlan = await loyaltyPlanRepo.GetByIdAsync(loyaltySubscription.LoyaltyPlanId, ct)
                ?? throw new InvalidOperationException("Plano de fidelidade não encontrado.");

            var eligibleServiceIds = (await loyaltyPlanServiceRepo.FindAsync(s => s.LoyaltyPlanId == loyaltyPlan.Id, ct))
                .Select(s => s.ServiceId).ToHashSet();
            if (!eligibleServiceIds.Contains(dto.ServiceId))
                throw new InvalidOperationException("Esse serviço não é coberto pelo plano de fidelidade.");

            if (loyaltyPlan.CutsPerMonth.HasValue && loyaltySubscription.CutsUsedThisPeriod >= loyaltyPlan.CutsPerMonth.Value)
                throw new InvalidOperationException("Limite de cortes do plano de fidelidade já atingido neste período.");
        }

        Appointment appointment;
        Professional? professional = null;

        // Toda a resolução de profissional + checagem de conflito + gravação roda dentro de uma
        // única transação: fecha a janela entre "verificar disponibilidade" e "persistir" que
        // permitiria dois clientes ocuparem o mesmo profissional/horário quase ao mesmo tempo.
        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            Guid? resolvedProfessionalId;

            if (dto.ProfessionalId.HasValue)
            {
                professional = await professionalRepo.GetByIdAsync(dto.ProfessionalId.Value, ct);
                if (professional == null || professional.BarberProfileId != dto.BarberProfileId || !professional.IsActive)
                    throw new KeyNotFoundException("Profissional não encontrado.");

                if (!await IsProfessionalAvailableAsync(barber, professional.Id, dayOfWeek, scheduledUtc, endTime, ct, dto.ServiceId))
                    throw new InvalidOperationException("Horário fora da disponibilidade do profissional.");

                resolvedProfessionalId = professional.Id;
            }
            else
            {
                var activeProfessionals = (await professionalRepo.FindAsync(
                    p => p.BarberProfileId == dto.BarberProfileId && p.IsActive, ct)).ToList();

                if (activeProfessionals.Count == 0)
                {
                    // Barbearia sem equipe cadastrada: mantém o comportamento histórico (sem profissional atribuído).
                    resolvedProfessionalId = null;
                }
                else
                {
                    resolvedProfessionalId = await AutoAssignProfessionalAsync(barber, activeProfessionals, dayOfWeek, scheduledUtc, endTime, ct, dto.ServiceId)
                        ?? throw new InvalidOperationException("Nenhum profissional disponível nesse horário.");

                    professional = activeProfessionals.First(p => p.Id == resolvedProfessionalId.Value);
                }
            }

            try
            {
                // Revalidação imediatamente antes de gravar (dentro da mesma transação serializável).
                if (await appointmentRepo.HasScheduledConflictAsync(dto.BarberProfileId, resolvedProfessionalId, scheduledUtc, endTime, null, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                if (await HasScheduleBlockAsync(dto.BarberProfileId, resolvedProfessionalId, scheduledUtc, endTime, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                appointment = Appointment.Create(clientProfile.Id, dto.BarberProfileId, dto.ServiceId,
                    scheduledUtc, service.DurationMinutes, dto.Notes, resolvedProfessionalId);

                await appointmentRepo.AddAsync(appointment, ct);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "agendamento público (CreateAsync)",
                    "Horário não disponível — outro agendamento foi criado ao mesmo tempo. Tente novamente.", ct,
                    barberProfileId: dto.BarberProfileId, professionalId: resolvedProfessionalId);
            }
        }

        // Anexa upsells selecionados (produtos/serviços com desconto oferecidos no checkout)
        var upsellItemDtos = new List<AppointmentUpsellItemDto>();
        if (dto.UpsellIds is { Count: > 0 })
        {
            var upsellIdSet = dto.UpsellIds.ToHashSet();
            var upsells = (await upsellRepo.FindAsync(
                u => upsellIdSet.Contains(u.Id) && u.BarberProfileId == dto.BarberProfileId && u.IsActive, ct)).ToList();

            decimal upsellsTotal = 0;
            foreach (var upsell in upsells)
            {
                string name;
                decimal originalPrice;
                if (upsell.ItemType == UpsellItemType.Product && upsell.ProductId.HasValue)
                {
                    var product = await productRepo.GetByIdAsync(upsell.ProductId.Value, ct);
                    name = product?.Name ?? "Produto";
                    originalPrice = product?.Price ?? 0;
                }
                else
                {
                    var upsellService = barber.Services.FirstOrDefault(s => s.Id == upsell.ServiceId);
                    name = upsellService?.Name ?? "Serviço";
                    originalPrice = upsellService?.Price ?? 0;
                }

                var item = AppointmentUpsellItem.FromUpsell(appointment.Id, upsell, name, originalPrice);
                await upsellItemRepo.AddAsync(item, ct);
                upsellsTotal += item.FinalPrice;
                upsellItemDtos.Add(new AppointmentUpsellItemDto(item.Id, item.ItemType.ToString(), item.Name, item.OriginalPrice, item.DiscountPercent, item.FinalPrice, item.ProductId, item.Quantity, item.IsPdvSale));
            }

            if (upsellsTotal > 0)
            {
                appointment.SetUpsellsTotal(upsellsTotal);
                appointmentRepo.Update(appointment);
            }
            await upsellItemRepo.SaveChangesAsync(ct);
        }

        // Aplicação de cupom desativada — feature de cupons removida do fluxo de agendamento.
        // (ICouponService/CouponService permanecem no código como dead code, sem chamadas aqui.)

        // Consome um corte do plano de fidelidade, se validado no início do método — mutuamente
        // exclusivo com cupom na prática (o cliente escolhe um ou outro na hora de agendar).
        // A elegibilidade/limite já foram checados ANTES do agendamento existir, então daqui pra
        // frente só aplica; nada aqui deve lançar exceção e deixar o agendamento pra trás sem
        // desconto vinculado.
        if (loyaltySubscription != null)
        {
            // Só o corte em si é coberto pela mensalidade — upsells (produtos/serviços extras
            // adicionados no checkout) continuam sendo cobrados normalmente do cliente.
            appointment.ApplyLoyaltyPlan(loyaltySubscription.Id, service.Price);
            appointmentRepo.Update(appointment);
            await appointmentRepo.SaveChangesAsync(ct);

            loyaltySubscription.ConsumeCut();
            loyaltySubscriptionRepo.Update(loyaltySubscription);
            await loyaltySubscriptionRepo.SaveChangesAsync(ct);
        }

        // Notifica o barbeiro sobre o novo agendamento
        await notificationService.NotifyBarberNewAppointment(
            barber.UserId, clientUser.Name, dto.ScheduledAt, service.Name, ct);

        // Tenta enviar WhatsApp (não bloqueia se falhar)
        try { await whatsApp.SendConfirmationAsync(clientUser.Phone, clientUser.Name, barber.BarberName, dto.ScheduledAt, service.Name); }
        catch { /* WhatsApp é opcional */ }

        var resolvedClientUser = clientUser
            ?? throw new InvalidOperationException("Erro ao identificar o cliente do atendimento.");

        return BuildDto(appointment, resolvedClientUser.Name, resolvedClientUser.Phone, barber.BarberName, barber.ShopName, service) with
        {
            UpsellsTotal = appointment.UpsellsTotal,
            UpsellItems = upsellItemDtos,
            ProfessionalId = professional?.Id,
            ProfessionalName = professional?.Name,
            UserCouponId = appointment.UserCouponId,
            DiscountAmount = appointment.DiscountAmount,
            FinalPrice = appointment.FinalPrice,
        };
    }

    // actingUserId: dono da barbearia (Barber) OU recepcionista com vínculo ativo — encaixe/walk-in
    // é uma das ações explicitamente liberadas pra recepção.
    public async Task<AppointmentDto> CreateWalkInAsync(Guid actingUserId, CreateWalkInAppointmentDto dto, CancellationToken ct = default)
    {
        var (actingBarberProfileId, _, _) = await ResolveActingContextAsync(actingUserId, ct);
        var barber = await barberRepo.GetWithDetailsAsync(actingBarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == dto.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        User? clientUser = null;
        ClientProfile? clientProfile = null;

        if (!string.IsNullOrWhiteSpace(dto.ClientPhone))
        {
            clientUser = (await userRepo.FindAsync(u => u.Phone == dto.ClientPhone && u.UserType == UserType.Client, ct)).FirstOrDefault();
            if (clientUser != null)
            {
                var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUser.Id, ct);
                clientProfile = profiles.FirstOrDefault();
            }
        }

        if (clientProfile == null)
        {
            var placeholderEmail = $"walkin-{Guid.NewGuid():N}@flow.local";
            var randomPassword = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString(), 12);
            var newUser = User.CreateClient(dto.ClientName, placeholderEmail, randomPassword, dto.ClientPhone ?? "");
            await userRepo.AddAsync(newUser, ct);
            await userRepo.SaveChangesAsync(ct);

            clientUser = newUser;
            var profiles = await clientProfileRepo.FindAsync(p => p.UserId == newUser.Id, ct);
            clientProfile = profiles.FirstOrDefault()
                ?? throw new InvalidOperationException("Erro ao criar perfil de cliente avulso.");
        }

        Professional? professional = null;
        if (dto.ProfessionalId.HasValue)
        {
            professional = await professionalRepo.GetByIdAsync(dto.ProfessionalId.Value, ct);
            if (professional == null || professional.BarberProfileId != barber.Id || !professional.IsActive)
                throw new KeyNotFoundException("Profissional não encontrado.");

            if ((await disabledServiceRepo.FindAsync(d => d.ProfessionalId == professional.Id && d.ServiceId == dto.ServiceId, ct)).Any())
                throw new InvalidOperationException("Este profissional não atende esse serviço.");
        }

        var now = DateTime.UtcNow;
        var endTime = now.AddMinutes(service.DurationMinutes);

        Appointment appointment;
        // Encaixe (walk-in) NÃO é mais ocupação forçada imediata — o cliente chegou fisicamente,
        // então entra direto na fila de atendimento (Confirmado + check-in), exatamente como um
        // agendamento marcado que acabou de chegar. Quem decide quando ele de fato começa é o
        // fluxo já existente de fila/chamar/iniciar (mesma tela, mesmo botão "Chamar"/"Iniciar") —
        // isso também é o que já protege contra dois atendimentos ao mesmo tempo pro mesmo
        // profissional (StartAsync/ProfessionalStartAsync), então não precisa duplicar essa checagem
        // aqui na criação. Só um horário explicitamente bloqueado na agenda ainda impede o encaixe.
        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                if (await HasScheduleBlockAsync(barber.Id, dto.ProfessionalId, now, endTime, ct))
                    throw new InvalidOperationException("Horário bloqueado na agenda.");

                appointment = Appointment.Create(clientProfile.Id, barber.Id, service.Id, now, service.DurationMinutes, dto.Notes, dto.ProfessionalId);
                appointment.Confirm();
                appointment.CheckIn(actingUserId);

                await appointmentRepo.AddAsync(appointment, ct);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "walk-in (dono/recepção)",
                    "Não foi possível criar o encaixe — tente novamente.", ct,
                    barberProfileId: barber.Id, professionalId: dto.ProfessionalId);
            }
        }

        await LogEventAsync(appointment.Id, AppointmentEventType.CheckedIn, actingUserId, ct);

        var resolvedClientUser = clientUser
            ?? throw new InvalidOperationException("Erro ao identificar o cliente do atendimento.");

        return BuildDto(appointment, resolvedClientUser.Name, resolvedClientUser.Phone, barber.BarberName, barber.ShopName, service) with
        {
            ProfessionalId = professional?.Id,
            ProfessionalName = professional?.Name,
        };
    }

    // Dono/recepção agendando pra um cliente que chegou/ligou mas prefere outro dia — mesma
    // resolução de cliente do walk-in (sem exigir conta), porém sem check-in: fica Confirmado
    // pra data futura, igual um agendamento público normal, com a mesma validação de
    // disponibilidade/conflito de CreateAsync.
    public async Task<AppointmentDto> CreateScheduledForClientAsync(Guid actingUserId, CreateScheduledAppointmentDto dto, CancellationToken ct = default)
    {
        var (actingBarberProfileId, _, _) = await ResolveActingContextAsync(actingUserId, ct);
        var barber = await barberRepo.GetWithDetailsAsync(actingBarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == dto.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        User? clientUser = null;
        ClientProfile? clientProfile = null;

        if (!string.IsNullOrWhiteSpace(dto.ClientPhone))
        {
            clientUser = (await userRepo.FindAsync(u => u.Phone == dto.ClientPhone && u.UserType == UserType.Client, ct)).FirstOrDefault();
            if (clientUser != null)
            {
                var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUser.Id, ct);
                clientProfile = profiles.FirstOrDefault();
            }
        }

        if (clientProfile == null)
        {
            var placeholderEmail = $"walkin-{Guid.NewGuid():N}@flow.local";
            var randomPassword = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString(), 12);
            var newUser = User.CreateClient(dto.ClientName, placeholderEmail, randomPassword, dto.ClientPhone ?? "");
            await userRepo.AddAsync(newUser, ct);
            await userRepo.SaveChangesAsync(ct);

            clientUser = newUser;
            var profiles = await clientProfileRepo.FindAsync(p => p.UserId == newUser.Id, ct);
            clientProfile = profiles.FirstOrDefault()
                ?? throw new InvalidOperationException("Erro ao criar perfil de cliente avulso.");
        }

        var scheduledUtc = DateTime.SpecifyKind(dto.ScheduledAt, DateTimeKind.Utc);
        var endTime = scheduledUtc.AddMinutes(service.DurationMinutes);
        var dayOfWeek = (DayOfWeekEnum)scheduledUtc.DayOfWeek;

        Appointment appointment;
        Professional? professional = null;

        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            Guid? resolvedProfessionalId;

            if (dto.ProfessionalId.HasValue)
            {
                professional = await professionalRepo.GetByIdAsync(dto.ProfessionalId.Value, ct);
                if (professional == null || professional.BarberProfileId != barber.Id || !professional.IsActive)
                    throw new KeyNotFoundException("Profissional não encontrado.");

                if (!await IsProfessionalAvailableAsync(barber, professional.Id, dayOfWeek, scheduledUtc, endTime, ct, dto.ServiceId))
                    throw new InvalidOperationException("Horário fora da disponibilidade do profissional.");

                resolvedProfessionalId = professional.Id;
            }
            else
            {
                // "Sem preferência" pelo balcão precisa do mesmo comportamento do agendamento
                // público: cair automaticamente no profissional disponível com menor carga no dia,
                // em vez de ficar sem profissional atribuído.
                var activeProfessionals = (await professionalRepo.FindAsync(
                    p => p.BarberProfileId == barber.Id && p.IsActive, ct)).ToList();

                if (activeProfessionals.Count == 0)
                {
                    resolvedProfessionalId = null;
                }
                else
                {
                    resolvedProfessionalId = await AutoAssignProfessionalAsync(barber, activeProfessionals, dayOfWeek, scheduledUtc, endTime, ct, dto.ServiceId)
                        ?? throw new InvalidOperationException("Nenhum profissional disponível nesse horário.");

                    professional = activeProfessionals.First(p => p.Id == resolvedProfessionalId.Value);
                }
            }

            try
            {
                if (await appointmentRepo.HasScheduledConflictAsync(barber.Id, resolvedProfessionalId, scheduledUtc, endTime, null, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                if (await HasScheduleBlockAsync(barber.Id, resolvedProfessionalId, scheduledUtc, endTime, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                appointment = Appointment.Create(clientProfile.Id, barber.Id, service.Id, scheduledUtc, service.DurationMinutes, dto.Notes, resolvedProfessionalId);
                appointment.Confirm();

                await appointmentRepo.AddAsync(appointment, ct);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "agendamento pelo balcão (CreateScheduledForClientAsync)",
                    "Não foi possível agendar — tente novamente.", ct,
                    barberProfileId: barber.Id, professionalId: resolvedProfessionalId);
            }
        }

        var resolvedClientUser = clientUser
            ?? throw new InvalidOperationException("Erro ao identificar o cliente do atendimento.");

        return BuildDto(appointment, resolvedClientUser.Name, resolvedClientUser.Phone, barber.BarberName, barber.ShopName, service) with
        {
            ProfessionalId = professional?.Id,
            ProfessionalName = professional?.Name,
        };
    }

    public async Task<AppointmentDto> ProfessionalCreateWalkInAsync(Guid professionalUserId, CreateWalkInAppointmentDto dto, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var barber = await barberRepo.GetWithDetailsAsync(professional.BarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == dto.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        if ((await disabledServiceRepo.FindAsync(d => d.ProfessionalId == professional.Id && d.ServiceId == dto.ServiceId, ct)).Any())
            throw new InvalidOperationException("Você não atende esse serviço.");

        User? clientUser = null;
        ClientProfile? clientProfile = null;

        if (!string.IsNullOrWhiteSpace(dto.ClientPhone))
        {
            clientUser = (await userRepo.FindAsync(u => u.Phone == dto.ClientPhone && u.UserType == UserType.Client, ct)).FirstOrDefault();
            if (clientUser != null)
            {
                var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUser.Id, ct);
                clientProfile = profiles.FirstOrDefault();
            }
        }

        if (clientProfile == null)
        {
            var placeholderEmail = $"walkin-{Guid.NewGuid():N}@flow.local";
            var randomPassword = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString(), 12);
            var newUser = User.CreateClient(dto.ClientName, placeholderEmail, randomPassword, dto.ClientPhone ?? "");
            await userRepo.AddAsync(newUser, ct);
            await userRepo.SaveChangesAsync(ct);

            clientUser = newUser;
            var profiles = await clientProfileRepo.FindAsync(p => p.UserId == newUser.Id, ct);
            clientProfile = profiles.FirstOrDefault()
                ?? throw new InvalidOperationException("Erro ao criar perfil de cliente avulso.");
        }

        var now = DateTime.UtcNow;
        var endTime = now.AddMinutes(service.DurationMinutes);

        Appointment appointment;
        // Mesmo raciocínio de CreateWalkInAsync: encaixe entra na fila (Confirmado + check-in),
        // não força InProgress. Mesmo o próprio profissional criando o encaixe pra si — ele confirma
        // o início de verdade pelo "Iniciar" já existente, que já protege contra dois atendimentos
        // simultâneos (StartAsync/ProfessionalStartAsync).
        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                if (await HasScheduleBlockAsync(barber.Id, professional.Id, now, endTime, ct))
                    throw new InvalidOperationException("Horário bloqueado na agenda.");

                appointment = Appointment.Create(clientProfile.Id, barber.Id, service.Id, now, service.DurationMinutes, dto.Notes, professional.Id);
                appointment.Confirm();
                appointment.CheckIn(professionalUserId);

                await appointmentRepo.AddAsync(appointment, ct);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "walk-in (profissional)",
                    "Não foi possível criar o encaixe — tente novamente.", ct,
                    barberProfileId: barber.Id, professionalId: professional.Id);
            }
        }

        await LogEventAsync(appointment.Id, AppointmentEventType.CheckedIn, professionalUserId, ct);

        var resolvedClientUser = clientUser
            ?? throw new InvalidOperationException("Erro ao identificar o cliente do atendimento.");

        return BuildDto(appointment, resolvedClientUser.Name, resolvedClientUser.Phone, barber.BarberName, barber.ShopName, service) with
        {
            ProfessionalId = professional.Id,
            ProfessionalName = professional.Name,
        };
    }

    // Profissional agendando pra um cliente que prefere outro dia/horário, em vez de atender
    // agora — mesma resolução de cliente do walk-in do profissional, mas sem check-in
    // (fica Confirmado pra data futura, igual CreateScheduledForClientAsync). O profissional
    // é sempre ele mesmo (resolvido pelo token), nunca escolhido no dto.
    public async Task<AppointmentDto> ProfessionalCreateScheduledAsync(Guid professionalUserId, CreateScheduledAppointmentDto dto, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var barber = await barberRepo.GetWithDetailsAsync(professional.BarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == dto.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        User? clientUser = null;
        ClientProfile? clientProfile = null;

        if (!string.IsNullOrWhiteSpace(dto.ClientPhone))
        {
            clientUser = (await userRepo.FindAsync(u => u.Phone == dto.ClientPhone && u.UserType == UserType.Client, ct)).FirstOrDefault();
            if (clientUser != null)
            {
                var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUser.Id, ct);
                clientProfile = profiles.FirstOrDefault();
            }
        }

        if (clientProfile == null)
        {
            var placeholderEmail = $"walkin-{Guid.NewGuid():N}@flow.local";
            var randomPassword = BCrypt.Net.BCrypt.HashPassword(Guid.NewGuid().ToString(), 12);
            var newUser = User.CreateClient(dto.ClientName, placeholderEmail, randomPassword, dto.ClientPhone ?? "");
            await userRepo.AddAsync(newUser, ct);
            await userRepo.SaveChangesAsync(ct);

            clientUser = newUser;
            var profiles = await clientProfileRepo.FindAsync(p => p.UserId == newUser.Id, ct);
            clientProfile = profiles.FirstOrDefault()
                ?? throw new InvalidOperationException("Erro ao criar perfil de cliente avulso.");
        }

        var scheduledUtc = DateTime.SpecifyKind(dto.ScheduledAt, DateTimeKind.Utc);
        var endTime = scheduledUtc.AddMinutes(service.DurationMinutes);
        var dayOfWeek = (DayOfWeekEnum)scheduledUtc.DayOfWeek;

        if (!await IsProfessionalAvailableAsync(barber, professional.Id, dayOfWeek, scheduledUtc, endTime, ct, dto.ServiceId))
            throw new InvalidOperationException("Horário fora da sua disponibilidade.");

        Appointment appointment;
        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                if (await appointmentRepo.HasScheduledConflictAsync(barber.Id, professional.Id, scheduledUtc, endTime, null, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                if (await HasScheduleBlockAsync(barber.Id, professional.Id, scheduledUtc, endTime, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                appointment = Appointment.Create(clientProfile.Id, barber.Id, service.Id, scheduledUtc, service.DurationMinutes, dto.Notes, professional.Id);
                appointment.Confirm();

                await appointmentRepo.AddAsync(appointment, ct);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "agendamento futuro (profissional)",
                    "Não foi possível agendar — tente novamente.", ct,
                    barberProfileId: barber.Id, professionalId: professional.Id);
            }
        }

        var resolvedClientUser = clientUser
            ?? throw new InvalidOperationException("Erro ao identificar o cliente do atendimento.");

        return BuildDto(appointment, resolvedClientUser.Name, resolvedClientUser.Phone, barber.BarberName, barber.ShopName, service) with
        {
            ProfessionalId = professional.Id,
            ProfessionalName = professional.Name,
        };
    }

    public async Task<AppointmentDto> AssignProfessionalAsync(Guid appointmentId, Guid actingUserId, Guid? professionalId, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barberProfileId)
            throw new UnauthorizedAccessException("Sem permissão.");

        // Toda a checagem + gravação roda dentro de uma transação serializable — troca de
        // profissional é sujeita à mesma janela de corrida que walk-in/início de atendimento.
        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                if (professionalId.HasValue)
                {
                    var professional = await professionalRepo.GetByIdAsync(professionalId.Value, ct);
                    if (professional == null || professional.BarberProfileId != barberProfileId || !professional.IsActive)
                        throw new KeyNotFoundException("Profissional não encontrado.");

                    if ((await disabledServiceRepo.FindAsync(d => d.ProfessionalId == professionalId.Value && d.ServiceId == appointment.ServiceId, ct)).Any())
                        throw new InvalidOperationException("Este profissional não atende esse serviço.");

                    // Reatribuir pra um profissional ocupado nesse horário não é permitido — o profissional
                    // anterior é preservado (a exceção interrompe antes de qualquer chamada a AssignProfessional).
                    if (await appointmentRepo.HasScheduledConflictAsync(barberProfileId, professionalId.Value, appointment.ScheduledAt, appointment.EndsAt, appointmentId, ct))
                        throw new InvalidOperationException("Este profissional já está ocupado nesse horário.");

                    // Ocupação ativa "agora" (Status == InProgress, independente de janela) só importa
                    // quando o próprio agendamento já é operacional (horário marcado já chegou/passou) —
                    // uma troca pra data futura não deve ser bloqueada só porque o profissional está
                    // atendendo alguém neste instante (ver Appointment.ScheduledAt no futuro).
                    if (appointment.ScheduledAt <= DateTime.UtcNow &&
                        await appointmentRepo.HasActiveAttendanceAsync(barberProfileId, professionalId.Value, appointmentId, ct))
                        throw new InvalidOperationException("Este profissional já está ocupado nesse horário.");

                    if (await HasScheduleBlockAsync(barberProfileId, professionalId.Value, appointment.ScheduledAt, appointment.EndsAt, ct))
                        throw new InvalidOperationException("Este profissional tem um bloqueio nesse horário.");
                }

                appointment.AssignProfessional(professionalId);
                appointmentRepo.Update(appointment);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (KeyNotFoundException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "troca de profissional (AssignProfessionalAsync)",
                    "Este profissional já está ocupado — tente novamente.", ct,
                    appointmentId: appointmentId, barberProfileId: barberProfileId, professionalId: professionalId);
            }
        }

        await LogEventAsync(appointment.Id, AppointmentEventType.ProfessionalAssigned, actingUserId, ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barberProfileId, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barberName, shopName);
        return BuildDto(appointment, "", null, barberName, shopName, null);
    }

    public async Task<AppointmentDto> SellProductAsync(Guid appointmentId, Guid barberUserId, Guid productId, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetByUserIdAsync(barberUserId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barber.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                var product = await productRepo.GetByIdAsync(productId, ct)
                    ?? throw new KeyNotFoundException("Produto não encontrado.");

                if (!product.IsActive || product.BarberProfileId != barber.Id)
                    throw new UnauthorizedAccessException("Produto não pertence a esta barbearia.");
                if (product.Stock <= 0)
                    throw new InvalidOperationException("Produto sem estoque.");

                var existing = (await upsellItemRepo.FindAsync(
                    i => i.AppointmentId == appointmentId && i.ProductId == productId && i.IsPdvSale, ct)).FirstOrDefault();

                if (existing != null)
                {
                    existing.IncrementQuantity(product.Price);
                    upsellItemRepo.Update(existing);
                }
                else
                {
                    var item = AppointmentUpsellItem.FromProductSale(appointmentId, product);
                    await upsellItemRepo.AddAsync(item, ct);
                }

                product.ReduceStock(1);
                productRepo.Update(product);
                await upsellItemRepo.SaveChangesAsync(ct);

                var allItems = await upsellItemRepo.FindAsync(i => i.AppointmentId == appointmentId, ct);
                appointment.SetUpsellsTotal(allItems.Sum(i => i.FinalPrice));
                appointmentRepo.Update(appointment);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (Exception exception) when (unitOfWork.IsConcurrencyConflict(exception))
            {
                await transaction.RollbackAsync(ct);
                throw new InvalidOperationException("O estoque foi alterado por outra venda. Atualize e tente novamente.", exception);
            }
            catch
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
        }

        var dayAppts = await appointmentRepo.GetByBarberAsync(barber.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber.BarberName, barber.ShopName);
        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, null);
    }

    public async Task<AppointmentDto> RemoveSaleItemAsync(Guid appointmentId, Guid barberUserId, Guid itemId, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetByUserIdAsync(barberUserId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barber.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        var item = await upsellItemRepo.GetByIdAsync(itemId, ct)
            ?? throw new KeyNotFoundException("Item não encontrado.");

        if (item.AppointmentId != appointmentId)
            throw new UnauthorizedAccessException("Item não pertence a este agendamento.");

        if (item.IsPdvSale && item.ProductId.HasValue)
        {
            var product = await productRepo.GetByIdAsync(item.ProductId.Value, ct);
            product?.RestoreStock(item.Quantity);
            if (product != null) productRepo.Update(product);
        }

        upsellItemRepo.Remove(item);
        await upsellItemRepo.SaveChangesAsync(ct);

        var allItems = await upsellItemRepo.FindAsync(i => i.AppointmentId == appointmentId, ct);
        appointment.SetUpsellsTotal(allItems.Sum(i => i.FinalPrice));
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barber.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber.BarberName, barber.ShopName);
        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, null);
    }

    public async Task<AppointmentDto> ConfirmAsync(Guid appointmentId, Guid actingUserId, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barberProfileId)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.Confirm();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        // Descobre o userId do cliente para notificar
        var clientProfiles = await clientProfileRepo.FindAsync(p => p.Id == appointment.ClientProfileId, ct);
        var clientProfile = clientProfiles.FirstOrDefault();
        if (clientProfile != null)
        {
            await notificationService.NotifyClientConfirmed(
                clientProfile.UserId, barberName, appointment.ScheduledAt, "", ct);
        }

        var dayAppts = await appointmentRepo.GetByBarberAsync(barberProfileId, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barberName, shopName);
        return BuildDto(appointment, "", null, barberName, shopName, null);
    }

    public async Task<AppointmentDto> StartAsync(Guid appointmentId, Guid actingUserId, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barberProfileId)
            throw new UnauthorizedAccessException("Sem permissão.");

        if (await operationalJourneyRepo.GetActiveByBarberProfileIdAsync(barberProfileId, ct) == null)
            throw new InvalidOperationException("A operação do dia ainda não foi aberta.");

        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                // Iniciar é sempre "agora" — se o profissional já tem outro atendimento InProgress
                // (mesmo que atrasado e fora da janela original), não pode iniciar um segundo.
                if (appointment.ProfessionalId.HasValue &&
                    await appointmentRepo.HasActiveAttendanceAsync(appointment.BarberProfileId, appointment.ProfessionalId.Value, appointmentId, ct))
                    throw new InvalidOperationException("Profissional já está em atendimento.");

                appointment.Start();
                appointmentRepo.Update(appointment);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "início de atendimento (StartAsync)",
                    "Profissional já está em atendimento — tente novamente.", ct,
                    appointmentId: appointmentId, barberProfileId: barberProfileId, professionalId: appointment.ProfessionalId);
            }
        }

        await LogEventAsync(appointment.Id, AppointmentEventType.Started, actingUserId, ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barberProfileId, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barberName, shopName);
        return BuildDto(appointment, "", null, barberName, shopName, null);
    }

    // actingUserId: dono da barbearia (Barber) OU recepcionista com vínculo ativo — ver
    // ResolveActingContextAsync. Mesmo endpoint pros dois papéis, sem duplicar serviço/controller.
    public async Task<AppointmentDto> CheckInAsync(Guid appointmentId, Guid actingUserId, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barberProfileId)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.CheckIn(actingUserId);
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);
        await LogEventAsync(appointment.Id, AppointmentEventType.CheckedIn, actingUserId, ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barberProfileId, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barberName, shopName);
        return BuildDto(appointment, "", null, barberName, shopName, null);
    }

    public async Task<AppointmentDto> MarkCalledAsync(Guid appointmentId, Guid actingUserId, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barberProfileId)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.MarkCalled();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);
        await LogEventAsync(appointment.Id, AppointmentEventType.Called, actingUserId, ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barberProfileId, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barberName, shopName);
        return BuildDto(appointment, "", null, barberName, shopName, null);
    }

    public async Task<AppointmentDto> MarkNoShowAsync(Guid appointmentId, Guid actingUserId, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barberProfileId)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.MarkNoShow();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);
        await LogEventAsync(appointment.Id, AppointmentEventType.MarkedNoShow, actingUserId, ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barberProfileId, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barberName, shopName);
        return BuildDto(appointment, "", null, barberName, shopName, null);
    }

    public async Task<IEnumerable<AppointmentDto>> GetQueueAsync(Guid actingUserId, DateTime date, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barberProfileId, date, ct);
        // Fila = quem já chegou (ArrivedAt) mas ainda não começou (StartedAt null) — ordem de
        // chegada, primeiro a chegar é o próximo a ser chamado, independente de já ter sido chamado antes.
        var queue = dayAppts
            .Where(a => a.Status == AppointmentStatus.Confirmed && a.ArrivedAt != null && a.StartedAt == null)
            .OrderBy(a => a.ArrivedAt);
        return queue.Select(a => MapFromLoaded(a, barberName, shopName)).ToList();
    }

    public async Task<AppointmentDto> CompleteAsync(Guid appointmentId, Guid barberUserId, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetByUserIdAsync(barberUserId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.BarberProfileId != barber.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        // Se há profissional atribuído, precisa gravar o mesmo split financeiro que o fluxo
        // /professional-complete grava — senão a comissão desse atendimento nunca aparece nos repasses.
        if (appointment.ProfessionalId.HasValue && appointment.SettlementStatus == null)
        {
            var professional = await professionalRepo.GetByIdAsync(appointment.ProfessionalId.Value, ct);
            if (professional != null)
                await RecordProfessionalFinancialSplitAsync(appointment, barber, professional, PaymentReceivedBy.Shop, ct);
        }

        appointment.Complete();
        appointmentRepo.Update(appointment);

        var clientProfile = await clientProfileRepo.GetByIdAsync(appointment.ClientProfileId, ct);
        if (clientProfile != null)
        {
            clientProfile.IncrementAppointments();
            clientProfileRepo.Update(clientProfile);
        }

        await appointmentRepo.SaveChangesAsync(ct);
        await LogEventAsync(appointment.Id, AppointmentEventType.Completed, barberUserId, ct);

        var dayAppts = await appointmentRepo.GetByBarberAsync(barber.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber.BarberName, barber.ShopName);
        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, null);
    }

    public async Task CancelAsync(Guid appointmentId, Guid userId, string? reason, CancellationToken ct = default)
    {
        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        // Descobre quem cancelou e valida que tem permissão: cliente do agendamento, barbeiro
        // dono do salão, ou recepcionista com vínculo ativo NESSA barbearia especificamente
        // (nunca confia só no papel do token — sempre confirma o vínculo).
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        var isOwnerBarber = barber != null && barber.Id == appointment.BarberProfileId;

        var clientProfiles = await clientProfileRepo.FindAsync(p => p.Id == appointment.ClientProfileId, ct);
        var cp = clientProfiles.FirstOrDefault();
        var isOwnerClient = cp != null && cp.UserId == userId;

        var isReceptionist = !isOwnerBarber && !isOwnerClient && (await staffMembershipRepo.FindAsync(
            m => m.UserId == userId && m.IsActive && m.BarberProfileId == appointment.BarberProfileId, ct)).Any();

        if (!isOwnerBarber && !isOwnerClient && !isReceptionist)
            throw new UnauthorizedAccessException("Sem permissão.");

        if (isOwnerBarber || isReceptionist)
        {
            // Barbeiro ou recepção cancelou → notifica cliente
            var shopBarber = barber ?? await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
            if (cp != null && shopBarber != null)
                await notificationService.NotifyClientCancelled(cp.UserId, shopBarber.BarberName, appointment.ScheduledAt, ct);
        }
        else
        {
            // Cliente cancelou → notifica barbeiro
            var apptBarber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
            if (apptBarber != null)
            {
                var clientUser = await userRepo.GetByIdAsync(userId, ct);
                if (clientUser != null)
                    await notificationService.NotifyBarberClientCancelled(apptBarber.UserId, clientUser.Name, appointment.ScheduledAt, ct);
            }
        }

        appointment.Cancel(reason);
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);
        await LogEventAsync(appointment.Id, AppointmentEventType.Cancelled, userId, ct);

        // Melhor esforço, igual à confirmação em CreateAsync: avisa o cliente por WhatsApp que o
        // agendamento foi cancelado (não importa quem cancelou). Uma falha aqui nunca desfaz nem
        // impede o cancelamento — o `Cancel`/`SaveChangesAsync` já rodaram com sucesso acima.
        if (cp != null)
        {
            var clientUserForWhatsApp = await userRepo.GetByIdAsync(cp.UserId, ct);
            if (clientUserForWhatsApp != null && !string.IsNullOrWhiteSpace(clientUserForWhatsApp.Phone))
            {
                try { await whatsApp.SendCancellationAsync(clientUserForWhatsApp.Phone, clientUserForWhatsApp.Name, appointment.ScheduledAt); }
                catch { /* WhatsApp é opcional */ }
            }
        }
    }

    public async Task<AppointmentDto> RescheduleAsync(Guid appointmentId, Guid userId, DateTime newDateTime, CancellationToken ct = default)
    {
        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        var barber = await barberRepo.GetWithDetailsAsync(appointment.BarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var isOwnerBarber = barber.UserId == userId;
        var clientProfiles = await clientProfileRepo.FindAsync(p => p.Id == appointment.ClientProfileId, ct);
        var isOwnerClient = clientProfiles.FirstOrDefault(cp => cp.UserId == userId) != null;
        var isReceptionist = !isOwnerBarber && !isOwnerClient && (await staffMembershipRepo.FindAsync(
            m => m.UserId == userId && m.IsActive && m.BarberProfileId == appointment.BarberProfileId, ct)).Any();
        if (!isOwnerBarber && !isOwnerClient && !isReceptionist)
            throw new UnauthorizedAccessException("Sem permissão.");

        var service = barber.Services.FirstOrDefault(s => s.Id == appointment.ServiceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        var endTime = newDateTime.AddMinutes(service.DurationMinutes);

        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                if (await appointmentRepo.HasScheduledConflictAsync(appointment.BarberProfileId, appointment.ProfessionalId, newDateTime, endTime, appointmentId, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                // Só checa ocupação ativa "agora" quando o novo horário em si já é "agora" — reagendar
                // pra uma data futura livre nunca deve ser bloqueado pelo profissional estar atendendo
                // alguém neste instante (o atendimento atual não tem nada a ver com o novo horário).
                if (appointment.ProfessionalId.HasValue && newDateTime <= DateTime.UtcNow &&
                    await appointmentRepo.HasActiveAttendanceAsync(appointment.BarberProfileId, appointment.ProfessionalId.Value, appointmentId, ct))
                    throw new InvalidOperationException("Horário não disponível.");

                if (await HasScheduleBlockAsync(appointment.BarberProfileId, appointment.ProfessionalId, newDateTime, endTime, ct))
                    throw new InvalidOperationException("Horário bloqueado na agenda.");

                appointment.Reschedule(newDateTime, service.DurationMinutes);
                appointmentRepo.Update(appointment);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "reagendamento (RescheduleAsync)",
                    "Horário não disponível — tente novamente.", ct,
                    appointmentId: appointmentId, barberProfileId: appointment.BarberProfileId, professionalId: appointment.ProfessionalId);
            }
        }

        await LogEventAsync(appointment.Id, AppointmentEventType.Rescheduled, userId, ct);

        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, service);
    }

    public async Task<IEnumerable<TimeSlotDto>> GetAvailableSlotsAsync(Guid barberProfileId, Guid serviceId, DateTime date, Guid? professionalId = null, CancellationToken ct = default)
    {
        var barber = await barberRepo.GetWithDetailsAsync(barberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == serviceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        var dayOfWeek = (DayOfWeekEnum)date.DayOfWeek;
        var utcDate = DateTime.SpecifyKind(date.Date, DateTimeKind.Utc);

        // Profissional específico escolhido: só a agenda dele importa, não a da barbearia inteira.
        if (professionalId.HasValue)
        {
            var professional = await professionalRepo.GetByIdAsync(professionalId.Value, ct);
            if (professional == null || professional.BarberProfileId != barberProfileId || !professional.IsActive)
                throw new KeyNotFoundException("Profissional não encontrado.");

            // Profissional desabilitou esse serviço explicitamente — não atende, sem checar agenda.
            if ((await disabledServiceRepo.FindAsync(d => d.ProfessionalId == professionalId.Value && d.ServiceId == serviceId, ct)).Any())
                return [];

            var availability = ResolveEffectiveAvailability(barber.Availabilities, professionalId, dayOfWeek);
            if (availability == null || await IsOnDayOffAsync(barberProfileId, professionalId, date, ct))
                return [];

            var appts = (await appointmentRepo.GetByProfessionalAsync(professionalId.Value, utcDate, ct))
                .Where(a => BlocksSlot(a.Status));
            var blocks = await GetBlocksForDayAsync(barberProfileId, professionalId, utcDate, ct);
            return BuildSlots(utcDate, availability, service.DurationMinutes, appts, blocks);
        }

        var activeProfessionals = (await professionalRepo.FindAsync(
            p => p.BarberProfileId == barberProfileId && p.IsActive, ct)).ToList();

        // Barbearia sem equipe cadastrada (ex.: só o dono atende): mantém o comportamento
        // histórico — uma agenda só, ligada à barbearia, sem dimensão de profissional.
        if (activeProfessionals.Count == 0)
        {
            var shopAvailability = ResolveEffectiveAvailability(barber.Availabilities, null, dayOfWeek);
            if (shopAvailability == null || await IsOnDayOffAsync(barberProfileId, null, date, ct))
                return [];

            var shopAppts = (await appointmentRepo.GetByBarberAsync(barberProfileId, utcDate, ct))
                .Where(a => BlocksSlot(a.Status));
            var shopBlocks = await GetBlocksForDayAsync(barberProfileId, null, utcDate, ct);
            return BuildSlots(utcDate, shopAvailability, service.DurationMinutes, shopAppts, shopBlocks);
        }

        // "Qualquer profissional": um horário aparece disponível se pelo menos um profissional
        // ativo consegue atender naquele instante — união das agendas individuais, não interseção.
        // Quem desabilitou esse serviço específico nem entra na união.
        var disabledProfessionalIds = (await disabledServiceRepo.FindAsync(d => d.ServiceId == serviceId, ct))
            .Select(d => d.ProfessionalId)
            .ToHashSet();

        var merged = new Dictionary<DateTime, bool>();
        foreach (var pro in activeProfessionals)
        {
            if (disabledProfessionalIds.Contains(pro.Id)) continue;

            var availability = ResolveEffectiveAvailability(barber.Availabilities, pro.Id, dayOfWeek);
            if (availability == null || await IsOnDayOffAsync(barberProfileId, pro.Id, date, ct))
                continue;

            var appts = (await appointmentRepo.GetByProfessionalAsync(pro.Id, utcDate, ct))
                .Where(a => BlocksSlot(a.Status));
            var proBlocks = await GetBlocksForDayAsync(barberProfileId, pro.Id, utcDate, ct);
            foreach (var slot in BuildSlots(utcDate, availability, service.DurationMinutes, appts, proBlocks))
            {
                var alreadyAvailable = merged.TryGetValue(slot.DateTime, out var existing) && existing;
                merged[slot.DateTime] = alreadyAvailable || slot.IsAvailable;
            }
        }

        return merged.OrderBy(kv => kv.Key).Select(kv => new TimeSlotDto(kv.Key, kv.Value)).ToList();
    }

    // Prioridade de resolução: grade específica do profissional naquele dia da semana, se existir
    // (mesmo que ela diga "não trabalha" — isso é um override válido); senão, a grade geral da barbearia.
    private static Availability? ResolveEffectiveAvailability(IEnumerable<Availability> all, Guid? professionalId, DayOfWeekEnum day)
    {
        if (professionalId.HasValue)
        {
            var specific = all.FirstOrDefault(a => a.ProfessionalId == professionalId.Value && a.DayOfWeek == day);
            if (specific != null) return specific.IsWorking ? specific : null;
        }
        var general = all.FirstOrDefault(a => a.ProfessionalId == null && a.DayOfWeek == day);
        return general is { IsWorking: true } ? general : null;
    }

    // Mesma prioridade: folga específica do profissional primeiro; senão, folga geral da barbearia
    // (barbearia fechada nesse dia fecha pra todo mundo, inclusive quem não tem override próprio).
    // Entrega 3, Bloco 2.14 — resolve quem está agindo pra um endpoint operacional: o dono
    // (Barber, escopo = a própria barbearia inteira) ou um Recepcionista com vínculo ATIVO
    // (BarberStaffMembership.IsActive) numa barbearia específica. Nunca confia só no papel do
    // token — sempre confirma o vínculo antes de liberar qualquer ação.
    private async Task<(Guid BarberProfileId, string BarberName, string ShopName)> ResolveActingContextAsync(Guid userId, CancellationToken ct)
    {
        var barber = await barberRepo.GetByUserIdAsync(userId, ct);
        if (barber != null) return (barber.Id, barber.BarberName, barber.ShopName);

        var membership = (await staffMembershipRepo.FindAsync(m => m.UserId == userId && m.IsActive, ct)).FirstOrDefault();
        if (membership != null)
        {
            var shop = await barberRepo.GetByIdAsync(membership.BarberProfileId, ct);
            if (shop != null) return (shop.Id, shop.BarberName, shop.ShopName);
        }

        throw new KeyNotFoundException("Acesso não encontrado.");
    }

    private async Task LogEventAsync(Guid appointmentId, AppointmentEventType eventType, Guid performedByUserId, CancellationToken ct, string? metadata = null)
    {
        await appointmentEventRepo.AddAsync(AppointmentEvent.Create(appointmentId, eventType, performedByUserId, metadata), ct);
        await appointmentEventRepo.SaveChangesAsync(ct);
    }

    private async Task<bool> IsOnDayOffAsync(Guid barberProfileId, Guid? professionalId, DateTime date, CancellationToken ct)
    {
        var dateOnly = date.Date;
        var dayOffs = (await dayOffRepo.FindAsync(d => d.BarberProfileId == barberProfileId
            && d.DateFrom.Date <= dateOnly && d.DateTo.Date >= dateOnly, ct)).ToList();
        if (professionalId.HasValue && dayOffs.Any(d => d.ProfessionalId == professionalId.Value)) return true;
        return dayOffs.Any(d => d.ProfessionalId == null);
    }

    // Entrega 3, Bloco 1.7 — mesma prioridade de DayOff: bloqueio específico do profissional
    // conta pra ele; bloqueio geral (ProfessionalId nulo) conta pra barbearia inteira, inclusive
    // pra quem não tem bloqueio próprio nesse horário.
    private async Task<bool> HasScheduleBlockAsync(Guid barberProfileId, Guid? professionalId, DateTime start, DateTime end, CancellationToken ct)
    {
        var blocks = await scheduleBlockRepo.FindAsync(b => b.BarberProfileId == barberProfileId
            && (b.ProfessionalId == null || b.ProfessionalId == professionalId)
            && b.StartAt < end && b.EndAt > start, ct);
        return blocks.Any();
    }

    private async Task<List<ScheduleBlock>> GetBlocksForDayAsync(Guid barberProfileId, Guid? professionalId, DateTime utcDate, CancellationToken ct)
    {
        // utcDate aqui é a data de calendário (BRT) já truncada, não o instante UTC do início do
        // dia — por isso passa por BrtDate pra virar o range [00:00 BRT, 00:00 BRT do dia seguinte).
        var dayStart = BrtDate.DayStartUtc(utcDate);
        var dayEnd = BrtDate.DayEndUtc(utcDate);
        var blocks = await scheduleBlockRepo.FindAsync(b => b.BarberProfileId == barberProfileId
            && (b.ProfessionalId == null || b.ProfessionalId == professionalId)
            && b.StartAt < dayEnd && b.EndAt > dayStart, ct);
        return blocks.ToList();
    }

    private async Task<bool> IsProfessionalAvailableAsync(BarberProfile barber, Guid? professionalId, DayOfWeekEnum dayOfWeek, DateTime scheduledUtc, DateTime endUtc, CancellationToken ct, Guid? serviceId = null)
    {
        // Profissional desabilitou esse serviço explicitamente — não atende, independente de horário.
        if (professionalId.HasValue && serviceId.HasValue &&
            (await disabledServiceRepo.FindAsync(d => d.ProfessionalId == professionalId.Value && d.ServiceId == serviceId.Value, ct)).Any())
            return false;

        var availability = ResolveEffectiveAvailability(barber.Availabilities, professionalId, dayOfWeek);
        if (availability == null) return false;

        var brOffset = TimeSpan.FromHours(3);
        // Dia de calendário BRT do agendamento — usar scheduledUtc.Date direto quebraria pra
        // horários entre 21h e 23h59 BRT, quando o instante UTC já virou o dia seguinte.
        var utcDate = BrtDate.ToBrtCalendarDate(scheduledUtc);

        // Um atendimento só é válido se começar E terminar dentro do MESMO período — nunca
        // atravessa o intervalo entre dois períodos do dia (ex.: o almoço entre manhã e tarde).
        var fitsInAPeriod = availability.Periods.Any(p =>
            scheduledUtc >= utcDate + p.StartTime + brOffset && endUtc <= utcDate + p.EndTime + brOffset);
        if (!fitsInAPeriod) return false;

        if (await IsOnDayOffAsync(barber.Id, professionalId, utcDate, ct)) return false;

        return !await HasScheduleBlockAsync(barber.Id, professionalId, scheduledUtc, endUtc, ct);
    }

    // Regra oficial de autoatribuição: entre os profissionais realmente disponíveis (grade +
    // folga + sem conflito), escolhe quem tem menos minutos agendados naquele dia. Empate é
    // resolvido por nome e, em último caso, por Id — nunca por sorteio, sempre determinístico.
    private async Task<Guid?> AutoAssignProfessionalAsync(BarberProfile barber, List<Professional> activeProfessionals,
        DayOfWeekEnum dayOfWeek, DateTime scheduledUtc, DateTime endUtc, CancellationToken ct, Guid? serviceId = null)
    {
        var candidates = new List<(Professional Professional, int MinutesScheduledToday)>();
        // scheduledUtc.Date puro quebraria pra horários entre 21h e 23h59 BRT (já é o dia UTC seguinte).
        var dayDate = BrtDate.ToBrtCalendarDate(scheduledUtc);

        foreach (var pro in activeProfessionals)
        {
            if (!await IsProfessionalAvailableAsync(barber, pro.Id, dayOfWeek, scheduledUtc, endUtc, ct, serviceId))
                continue;

            if (await appointmentRepo.HasScheduledConflictAsync(barber.Id, pro.Id, scheduledUtc, endUtc, null, ct))
                continue;

            var dayAppointments = (await appointmentRepo.GetByProfessionalAsync(pro.Id, dayDate, ct))
                .Where(a => CountsTowardDailyLoad(a.Status));
            var minutesScheduled = dayAppointments.Sum(a => (int)(a.EndsAt - a.ScheduledAt).TotalMinutes);

            candidates.Add((pro, minutesScheduled));
        }

        if (candidates.Count == 0) return null;

        var chosen = candidates
            .OrderBy(c => c.MinutesScheduledToday)
            .ThenBy(c => c.Professional.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(c => c.Professional.Id)
            .First();

        return chosen.Professional.Id;
    }

    // Mesma regra de HasScheduledConflictAsync: só o que realmente ocupa agenda bloqueia um horário.
    // Completed é histórico (não segura horário futuro), igual Cancelled e NoShow.
    private static bool BlocksSlot(AppointmentStatus status) =>
        status is AppointmentStatus.Pending or AppointmentStatus.Confirmed or AppointmentStatus.InProgress;

    // Regra separada e deliberadamente diferente de BlocksSlot: carga diária pra autoatribuição
    // é sobre quanto trabalho o profissional já tem no dia (pra distribuir de forma justa), não
    // sobre o que ocupa agenda. Completed conta aqui (foi trabalho de verdade), mesmo não bloqueando
    // horário nenhum. Cancelled/NoShow nunca contam — não viraram atendimento real.
    private static bool CountsTowardDailyLoad(AppointmentStatus status) =>
        status is AppointmentStatus.Pending or AppointmentStatus.Confirmed or AppointmentStatus.InProgress or AppointmentStatus.Completed;

    private static List<TimeSlotDto> BuildSlots(DateTime utcDate, Availability availability, int durationMinutes,
        IEnumerable<Appointment> blockingAppointments, IEnumerable<ScheduleBlock> blocks)
    {
        // Availability.Periods são cadastrados em horário de Brasília (UTC-3, sem horário de
        // verão desde 2019). Somamos o offset pra virar o instante UTC correto — sem isso,
        // "20:00" era gravado como 20:00 UTC (= 17:00 em Brasília), cortando os últimos horários
        // da tarde/noite quando exibidos no fuso do cliente.
        var brOffset = TimeSpan.FromHours(3);
        var appts = blockingAppointments as ICollection<Appointment> ?? blockingAppointments.ToList();
        var blockList = blocks as ICollection<ScheduleBlock> ?? blocks.ToList();

        var slots = new List<TimeSlotDto>();
        // Cada período gera seus próprios slots de forma independente — um serviço nunca
        // atravessa pro período seguinte, então o buraco entre dois períodos (ex.: almoço)
        // nunca vira um horário disponível.
        foreach (var period in availability.Periods.OrderBy(p => p.StartTime))
        {
            var current = utcDate + period.StartTime + brOffset;
            var end = utcDate + period.EndTime + brOffset;

            while (current.AddMinutes(durationMinutes) <= end)
            {
                var slotEnd = current.AddMinutes(durationMinutes);
                var isOccupied = appts.Any(a => current < a.EndsAt && slotEnd > a.ScheduledAt)
                    || blockList.Any(b => current < b.EndAt && slotEnd > b.StartAt);
                slots.Add(new TimeSlotDto(current, !isOccupied));
                current = current.AddMinutes(availability.SlotIntervalMinutes);
            }
        }
        return slots;
    }

    public async Task<AppointmentDto> MarkPaidAsync(Guid appointmentId, Guid clientUserId, CancellationToken ct = default)
    {
        var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUserId, ct);
        var clientProfile = profiles.FirstOrDefault()
            ?? throw new KeyNotFoundException("Perfil de cliente não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ClientProfileId != clientProfile.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.MarkPaid();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        return BuildDto(appointment, clientProfile?.User?.Name ?? "", null,
            barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<IEnumerable<AppointmentDto>> GetClientAppointmentsAsync(Guid clientUserId, CancellationToken ct = default)
    {
        var profiles = await clientProfileRepo.FindAsync(p => p.UserId == clientUserId, ct);
        var clientProfile = profiles.FirstOrDefault();
        if (clientProfile == null) return [];

        var appointments = await appointmentRepo.GetByClientAsync(clientProfile.Id, ct);
        return appointments.Select(a => MapFromLoaded(a,
            a.BarberProfile?.BarberName ?? "",
            a.BarberProfile?.ShopName ?? "")).ToList();
    }

    public async Task<IEnumerable<AppointmentDto>> GetBarberAppointmentsAsync(Guid actingUserId, DateTime date, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointments = await appointmentRepo.GetByBarberAsync(barberProfileId, date, ct);
        return appointments.Select(a => MapFromLoaded(a, barberName, shopName)).ToList();
    }

    public async Task<IEnumerable<AppointmentDto>> GetPendingAppointmentsAsync(Guid actingUserId, CancellationToken ct = default)
    {
        var (barberProfileId, barberName, shopName) = await ResolveActingContextAsync(actingUserId, ct);

        var appointments = await appointmentRepo.GetPendingByBarberAsync(barberProfileId, ct);
        return appointments.Select(a => MapFromLoaded(a, barberName, shopName)).ToList();
    }

    public async Task<IEnumerable<BookingClientDto>> GetBookingClientsAsync(Guid actingUserId, CancellationToken ct = default)
    {
        var (barberProfileId, _, _) = await ResolveActingContextAsync(actingUserId, ct);
        var appointments = await appointmentRepo.GetDistinctClientsAsync(barberProfileId, null, ct);
        return MapDistinctBookingClients(appointments);
    }

    public async Task<IEnumerable<BookingClientDto>> GetProfessionalBookingClientsAsync(Guid professionalUserId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointments = await appointmentRepo.GetDistinctClientsAsync(professional.BarberProfileId, professional.Id, ct);
        return MapDistinctBookingClients(appointments);
    }

    private static IEnumerable<BookingClientDto> MapDistinctBookingClients(IEnumerable<Appointment> appointments)
        => appointments
            .Where(a => a.ClientProfile?.User != null)
            .GroupBy(a => a.ClientProfileId)
            .Select(g => new BookingClientDto(
                g.Key,
                g.First().ClientProfile!.User.Name,
                g.First().ClientProfile!.User.Phone,
                g.Max(a => a.ScheduledAt)))
            .OrderByDescending(c => c.LastVisit)
            .Take(200)
            .ToList();

    public async Task<IEnumerable<AppointmentDto>> GetProfessionalAppointmentsAsync(Guid professionalUserId, DateTime date, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var barber = await barberRepo.GetByIdAsync(professional.BarberProfileId, ct);
        var appointments = await appointmentRepo.GetByProfessionalAsync(professional.Id, date, ct);
        return appointments.Select(a => MapFromLoaded(a, barber?.BarberName ?? "", barber?.ShopName ?? "")).ToList();
    }

    public async Task<AppointmentDto> ProfessionalConfirmAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");
        if (appointment.Status != AppointmentStatus.Pending)
            throw new InvalidOperationException("Somente atendimentos pendentes podem ser confirmados.");

        appointment.Confirm();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var clientProfiles = await clientProfileRepo.FindAsync(p => p.Id == appointment.ClientProfileId, ct);
        var clientProfile = clientProfiles.FirstOrDefault();
        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        if (clientProfile != null && barber != null)
            await notificationService.NotifyClientConfirmed(clientProfile.UserId, barber.BarberName, appointment.ScheduledAt, "", ct);

        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber?.BarberName ?? "", barber?.ShopName ?? "");
        return BuildDto(appointment, "", null, barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<AppointmentDto> ProfessionalStartAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");
        if (appointment.Status != AppointmentStatus.Confirmed)
            throw new InvalidOperationException("Somente atendimentos confirmados podem ser iniciados.");

        if (await operationalJourneyRepo.GetActiveByBarberProfileIdAsync(appointment.BarberProfileId, ct) == null)
            throw new InvalidOperationException("A operação do dia ainda não foi aberta.");

        await using (var transaction = await unitOfWork.BeginTransactionAsync(ct))
        {
            try
            {
                if (await appointmentRepo.HasActiveAttendanceAsync(appointment.BarberProfileId, professional.Id, appointmentId, ct))
                    throw new InvalidOperationException("Você já está em atendimento.");

                appointment.Start();
                appointmentRepo.Update(appointment);
                await appointmentRepo.SaveChangesAsync(ct);
                await transaction.CommitAsync(ct);
            }
            catch (InvalidOperationException)
            {
                await transaction.RollbackAsync(ct);
                throw;
            }
            catch (Exception ex)
            {
                throw await HandleTransactionFailureAsync(ex, transaction, "início de atendimento (ProfessionalStartAsync)",
                    "Você já está em atendimento — tente novamente.", ct,
                    appointmentId: appointmentId, barberProfileId: appointment.BarberProfileId, professionalId: professional.Id);
            }
        }

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber?.BarberName ?? "", barber?.ShopName ?? "");
        return BuildDto(appointment, "", null, barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<AppointmentDto> ProfessionalCheckInAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.CheckIn(professionalUserId);
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber?.BarberName ?? "", barber?.ShopName ?? "");
        return BuildDto(appointment, "", null, barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<AppointmentDto> ProfessionalMarkCalledAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.MarkCalled();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber?.BarberName ?? "", barber?.ShopName ?? "");
        return BuildDto(appointment, "", null, barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<AppointmentDto> ProfessionalMarkNoShowAsync(Guid appointmentId, Guid professionalUserId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");

        appointment.MarkNoShow();
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber?.BarberName ?? "", barber?.ShopName ?? "");
        return BuildDto(appointment, "", null, barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<AppointmentDto> ProfessionalCompleteAsync(Guid appointmentId, Guid professionalUserId, PaymentReceivedBy paymentReceivedBy, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");
        if (appointment.Status != AppointmentStatus.InProgress)
            throw new InvalidOperationException("Somente atendimentos em andamento podem ser concluídos.");

        var barber = await barberRepo.GetWithDetailsAsync(appointment.BarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        await RecordProfessionalFinancialSplitAsync(appointment, barber, professional, paymentReceivedBy, ct);
        appointment.Complete();
        appointmentRepo.Update(appointment);

        var clientProfile = await clientProfileRepo.GetByIdAsync(appointment.ClientProfileId, ct);
        if (clientProfile != null)
        {
            clientProfile.IncrementAppointments();
            clientProfileRepo.Update(clientProfile);
        }

        await appointmentRepo.SaveChangesAsync(ct);

        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber.BarberName, barber.ShopName);
        var service = barber.Services.FirstOrDefault(s => s.Id == appointment.ServiceId);
        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, service);
    }

    public async Task<AppointmentDto> ProfessionalSellProductAsync(Guid appointmentId, Guid professionalUserId, Guid productId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");
        if (appointment.Status != AppointmentStatus.InProgress)
            throw new InvalidOperationException("Produtos só podem ser adicionados durante um atendimento em andamento.");

        var product = await productRepo.GetByIdAsync(productId, ct)
            ?? throw new KeyNotFoundException("Produto não encontrado.");
        if (!product.IsActive || product.BarberProfileId != appointment.BarberProfileId)
            throw new UnauthorizedAccessException("Produto não pertence a esta barbearia.");

        if (product.Stock <= 0)
            throw new InvalidOperationException("Produto sem estoque.");

        var existing = (await upsellItemRepo.FindAsync(
            i => i.AppointmentId == appointmentId && i.ProductId == productId && i.IsPdvSale, ct)).FirstOrDefault();

        if (existing != null)
        {
            existing.IncrementQuantity(product.Price);
            upsellItemRepo.Update(existing);
        }
        else
        {
            var item = AppointmentUpsellItem.FromProductSale(appointmentId, product);
            await upsellItemRepo.AddAsync(item, ct);
        }

        product.ReduceStock(1);
        productRepo.Update(product);
        await upsellItemRepo.SaveChangesAsync(ct);

        var allItems = await upsellItemRepo.FindAsync(i => i.AppointmentId == appointmentId, ct);
        appointment.SetUpsellsTotal(allItems.Sum(i => i.FinalPrice));
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber?.BarberName ?? "", barber?.ShopName ?? "");
        return BuildDto(appointment, "", null, barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    public async Task<AppointmentDto> ProfessionalSellServiceAsync(Guid appointmentId, Guid professionalUserId, Guid serviceId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");
        if (appointment.Status != AppointmentStatus.InProgress)
            throw new InvalidOperationException("Serviços só podem ser adicionados durante um atendimento em andamento.");

        var barber = await barberRepo.GetWithDetailsAsync(appointment.BarberProfileId, ct)
            ?? throw new KeyNotFoundException("Barbeiro não encontrado.");

        var service = barber.Services.FirstOrDefault(s => s.Id == serviceId)
            ?? throw new KeyNotFoundException("Serviço não encontrado.");

        var existing = (await upsellItemRepo.FindAsync(
            i => i.AppointmentId == appointmentId && i.ServiceId == serviceId && i.IsPdvSale, ct)).FirstOrDefault();

        if (existing != null)
        {
            existing.IncrementQuantity(service.Price);
            upsellItemRepo.Update(existing);
        }
        else
        {
            var item = AppointmentUpsellItem.FromServiceSale(appointmentId, service);
            await upsellItemRepo.AddAsync(item, ct);
        }

        await upsellItemRepo.SaveChangesAsync(ct);

        var allItems = await upsellItemRepo.FindAsync(i => i.AppointmentId == appointmentId, ct);
        appointment.SetUpsellsTotal(allItems.Sum(i => i.FinalPrice));
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber.BarberName, barber.ShopName);
        return BuildDto(appointment, "", null, barber.BarberName, barber.ShopName, null);
    }

    public async Task<AppointmentDto> ProfessionalRemoveSaleItemAsync(Guid appointmentId, Guid professionalUserId, Guid itemId, CancellationToken ct = default)
    {
        var professional = (await professionalRepo.FindAsync(p => p.UserId == professionalUserId, ct)).FirstOrDefault()
            ?? throw new KeyNotFoundException("Acesso de profissional não encontrado.");

        var appointment = await appointmentRepo.GetByIdAsync(appointmentId, ct)
            ?? throw new KeyNotFoundException("Agendamento não encontrado.");

        if (appointment.ProfessionalId != professional.Id)
            throw new UnauthorizedAccessException("Sem permissão.");
        if (appointment.Status != AppointmentStatus.InProgress)
            throw new InvalidOperationException("Itens só podem ser removidos durante um atendimento em andamento.");

        var item = await upsellItemRepo.GetByIdAsync(itemId, ct)
            ?? throw new KeyNotFoundException("Item não encontrado.");

        if (item.AppointmentId != appointmentId)
            throw new UnauthorizedAccessException("Item não pertence a este agendamento.");

        if (item.IsPdvSale && item.ProductId.HasValue)
        {
            var product = await productRepo.GetByIdAsync(item.ProductId.Value, ct);
            product?.RestoreStock(item.Quantity);
            if (product != null) productRepo.Update(product);
        }

        upsellItemRepo.Remove(item);
        await upsellItemRepo.SaveChangesAsync(ct);

        var allItems = await upsellItemRepo.FindAsync(i => i.AppointmentId == appointmentId, ct);
        appointment.SetUpsellsTotal(allItems.Sum(i => i.FinalPrice));
        appointmentRepo.Update(appointment);
        await appointmentRepo.SaveChangesAsync(ct);

        var barber = await barberRepo.GetByIdAsync(appointment.BarberProfileId, ct);
        var dayAppts = await appointmentRepo.GetByProfessionalAsync(professional.Id, BrtDate.ToBrtCalendarDate(appointment.ScheduledAt), ct);
        var found = dayAppts.FirstOrDefault(a => a.Id == appointmentId);
        if (found != null) return MapFromLoaded(found, barber?.BarberName ?? "", barber?.ShopName ?? "");
        return BuildDto(appointment, "", null, barber?.BarberName ?? "", barber?.ShopName ?? "", null);
    }

    private static AppointmentDto MapFromLoaded(Appointment a, string barberName, string shopName) => new(
        a.Id, a.ClientProfileId,
        a.ClientProfile?.User?.Name ?? "",
        a.ClientProfile?.User?.Phone,
        a.ClientProfile?.User?.ProfilePhotoUrl,
        a.BarberProfileId, barberName, shopName,
        a.ServiceId, a.Service?.Name ?? "", a.Service?.Price ?? 0, a.Service?.DurationMinutes ?? 0, a.Service?.ImageUrl,
        a.ScheduledAt, a.EndsAt, a.Status.ToString(), a.Notes, a.CancellationReason,
        a.Review != null, a.IsPaid, a.PaidAt,
        a.UserCouponId, a.DiscountAmount, a.FinalPrice, null,
        a.UpsellsTotal,
        a.UpsellItems?.Select(u => new AppointmentUpsellItemDto(u.Id, u.ItemType.ToString(), u.Name, u.OriginalPrice, u.DiscountPercent, u.FinalPrice, u.ProductId, u.Quantity, u.IsPdvSale, u.ServiceId)).ToList(),
        a.StartedAt, a.CompletedAt, a.ProfessionalId, a.Professional?.Name,
        a.ProfessionalCommissionPercentSnapshot, a.ShopAmount, a.ProfessionalAmount, a.PaymentReceivedBy?.ToString(),
        a.SettlementStatus?.ToString(), a.SettledAt, a.ArrivedAt, a.CalledAt, ComputeOperationalStage(a));

    private static AppointmentDto BuildDto(Appointment a, string clientName, string? clientPhone,
        string barberName, string shopName, Service? service) => new(
        a.Id, a.ClientProfileId, clientName, clientPhone, null,
        a.BarberProfileId, barberName, shopName,
        a.ServiceId, service?.Name ?? "", service?.Price ?? 0, service?.DurationMinutes ?? 0, service?.ImageUrl,
        a.ScheduledAt, a.EndsAt, a.Status.ToString(), a.Notes, a.CancellationReason,
        false, a.IsPaid, a.PaidAt,
        StartedAt: a.StartedAt, CompletedAt: a.CompletedAt,
        ProfessionalCommissionPercentSnapshot: a.ProfessionalCommissionPercentSnapshot,
        ShopAmount: a.ShopAmount, ProfessionalAmount: a.ProfessionalAmount, PaymentReceivedBy: a.PaymentReceivedBy?.ToString(),
        ArrivedAt: a.ArrivedAt, CalledAt: a.CalledAt, OperationalStage: ComputeOperationalStage(a));

    // Entrega 3, Bloco 2.8 — "chegou"/"na fila"/"chamado" são derivados na leitura, nunca um
    // Status próprio (ver comentário em Appointment.cs).
    private static string? ComputeOperationalStage(Appointment a)
    {
        if (a.Status != AppointmentStatus.Confirmed) return null;
        if (a.ArrivedAt == null) return "AwaitingArrival";
        if (a.CalledAt == null) return "Waiting";
        return "Called";
    }
}
