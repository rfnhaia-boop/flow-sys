using BarberShop.Domain.Enums;
using BarberShop.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace BarberShop.Tests;

// Fase 8 da consolidação de produção: exercita de verdade o caminho de SQLSTATE 40001
// (serialization_failure) do Postgres, não só por leitura de código.
//
// Reprodução DETERMINÍSTICA (não depende de race/timing): duas transações Serializable
// controladas manualmente, passo a passo, no padrão clássico de "write skew" — as duas leem o
// mesmo predicado (nenhum InProgress pro profissional X) ANTES de qualquer uma escrever, e
// cada uma escreve um agendamento DIFERENTE que passaria a bater nesse mesmo predicado. Esse é
// exatamente o cenário real do double-booking (dois agendamentos concorrentes pro mesmo
// profissional), reproduzido sem depender de duas requisições HTTP baterem no milissegundo
// certo — controlamos a ordem exata dos passos no próprio teste.
//
// Não forçamos isso ATRAVÉS do AppointmentService real porque a proteção lógica
// (HasActiveAttendanceAsync, checada dentro da mesma transação antes de escrever) já rejeita a
// segunda operação antes dela conseguir chegar a esse nível de conflito genuíno do banco — os 4
// cenários de concorrência da Fase 8 anterior (AppointmentPostgresConcurrencyTests) provam
// exatamente isso, e é o resultado CORRETO e desejado. Por isso a reprodução do SQLSTATE em si
// usa SQL controlado diretamente (permitido pela missão), e a tradução (IsConcurrencyConflict)
// é testada separadamente com a exceção REAL resultante — não uma simulada.
[Collection("Postgres")]
public class PostgresSerializationConflictTests(PostgresConcurrencyFixture fixture)
{
    private async Task<PostgresException> ForceRealSerializationFailureAsync()
    {
        await using var seedDb = fixture.NewContext();
        var (barber, svc) = await TestFixture.SeedShopAsync(seedDb);
        var pro = await TestFixture.AddProfessionalAsync(seedDb, barber.Id, $"Pro-SSI-{Guid.NewGuid():N}");

        var cliente1 = await TestFixture.CreateClientUserAsync(seedDb, "Cliente SSI 1");
        var cliente1ProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, cliente1);
        var apt1 = await TestFixture.SeedAppointmentAsync(seedDb, cliente1ProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-10), 30, pro.Id, AppointmentStatus.Confirmed);

        var cliente2 = await TestFixture.CreateClientUserAsync(seedDb, "Cliente SSI 2");
        var cliente2ProfileId = await TestFixture.GetClientProfileIdAsync(seedDb, cliente2);
        var apt2 = await TestFixture.SeedAppointmentAsync(seedDb, cliente2ProfileId, barber.Id, svc.Id,
            DateTime.UtcNow.AddMinutes(-5), 30, pro.Id, AppointmentStatus.Confirmed);

        await using var conn1 = new NpgsqlConnection(fixture.ConnectionString);
        await using var conn2 = new NpgsqlConnection(fixture.ConnectionString);
        await conn1.OpenAsync();
        await conn2.OpenAsync();

        await using var tx1 = await conn1.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        await using var tx2 = await conn2.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

        // Passo 1 — as DUAS leem o mesmo predicado ANTES de qualquer uma escrever (igual ao
        // HasActiveAttendanceAsync real: "existe algum InProgress pra esse profissional?").
        async Task<int> CountInProgressAsync(NpgsqlConnection conn, NpgsqlTransaction tx)
        {
            await using var cmd = new NpgsqlCommand(
                "SELECT COUNT(*) FROM \"Appointments\" WHERE \"ProfessionalId\" = @p AND \"Status\" = 'InProgress'", conn, tx);
            cmd.Parameters.AddWithValue("p", pro.Id);
            return Convert.ToInt32(await cmd.ExecuteScalarAsync());
        }

        Assert.Equal(0, await CountInProgressAsync(conn1, tx1));
        Assert.Equal(0, await CountInProgressAsync(conn2, tx2));

        // Passo 2 — T1 escreve (apt1 → InProgress) e comita primeiro. Isso sozinho não conflita
        // com nada ainda.
        await using (var cmd1 = new NpgsqlCommand(
            "UPDATE \"Appointments\" SET \"Status\" = 'InProgress' WHERE \"Id\" = @id", conn1, tx1))
        {
            cmd1.Parameters.AddWithValue("id", apt1.Id);
            await cmd1.ExecuteNonQueryAsync();
        }
        await tx1.CommitAsync();

        // Passo 3 — T2 escreve (apt2 → InProgress) e tenta comitar. A leitura de T2 no passo 1
        // ("nenhum InProgress") ficou inválida pelo commit de T1 — e o novo valor que T2 está
        // escrevendo bateria no MESMO predicado que T2 já tinha lido. Postgres detecta o ciclo
        // de rw-antidependência (write skew clássico) e aborta com SQLSTATE 40001.
        // Postgres pode detectar o conflito no próprio UPDATE (comum quando o predicate lock é
        // violado imediatamente) ou só no COMMIT, dependendo do padrão exato de leitura/escrita —
        // por isso o Assert.ThrowsAsync cobre a sequência inteira, não só o commit.
        var ex = await Assert.ThrowsAsync<PostgresException>(async () =>
        {
            await using var cmd2 = new NpgsqlCommand(
                "UPDATE \"Appointments\" SET \"Status\" = 'InProgress' WHERE \"Id\" = @id", conn2, tx2);
            cmd2.Parameters.AddWithValue("id", apt2.Id);
            await cmd2.ExecuteNonQueryAsync();
            await tx2.CommitAsync();
        });
        return ex;
    }

    [Fact]
    public async Task WriteSkewEntreTransacoesSerializable_ProduzSqlState40001Real()
    {
        var ex = await ForceRealSerializationFailureAsync();

        Assert.Equal("40001", ex.SqlState); // serialization_failure — não simulado, o Postgres real que gerou.
    }

    [Fact]
    public async Task IsConcurrencyConflict_ReconheceExcecaoRealDeSerializationFailure()
    {
        var ex = await ForceRealSerializationFailureAsync();
        var unitOfWork = new UnitOfWork(fixture.NewContext());

        Assert.True(unitOfWork.IsConcurrencyConflict(ex));
    }

    [Fact]
    public async Task IsConcurrencyConflict_AtravessaInnerExceptionDeDbUpdateException()
    {
        // No caminho real da aplicação, a PostgresException nunca chega pura no catch do
        // AppointmentService — o EF embrulha em DbUpdateException (SaveChangesAsync) e, quando
        // Task.WhenAll agrega falhas concorrentes, pode vir dentro de AggregateException também.
        // IsConcurrencyConflict precisa atravessar essas camadas, não só reconhecer a exceção nua.
        var ex = await ForceRealSerializationFailureAsync();
        var unitOfWork = new UnitOfWork(fixture.NewContext());

        var wrapped = new DbUpdateException("Erro ao salvar", ex);
        Assert.True(unitOfWork.IsConcurrencyConflict(wrapped));

        var doubleWrapped = new DbUpdateException("Erro externo", wrapped);
        Assert.True(unitOfWork.IsConcurrencyConflict(doubleWrapped));
    }

    [Fact]
    public void IsConcurrencyConflict_NaoDaFalsoPositivoParaExcecaoNaoRelacionada()
    {
        var unitOfWork = new UnitOfWork(fixture.NewContext());

        Assert.False(unitOfWork.IsConcurrencyConflict(new InvalidOperationException("erro qualquer, sem relação com concorrência")));
        Assert.False(unitOfWork.IsConcurrencyConflict(new DbUpdateException("erro qualquer", new InvalidOperationException("não é conflito"))));
    }
}
