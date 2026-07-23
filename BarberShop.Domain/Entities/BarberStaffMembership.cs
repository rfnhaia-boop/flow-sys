using BarberShop.Domain.Common;
using BarberShop.Domain.Enums;

namespace BarberShop.Domain.Entities;

// Entrega 3, Bloco 2.14 — vínculo operacional entre um User (identidade global) e uma barbearia,
// mesmo princípio já usado pra separar User de Professional. Não amarra a identidade a uma única
// barbearia: a mesma pessoa pode ter vínculos em mais de uma (cada um com seu próprio IsActive),
// pode ser desativada sem excluir o User, e o histórico de ações (AppointmentEvent) continua
// íntegro mesmo depois do vínculo desativado.
public class BarberStaffMembership : BaseEntity
{
    public Guid UserId { get; private set; }
    public Guid BarberProfileId { get; private set; }
    public StaffRole Role { get; private set; }

    protected BarberStaffMembership() { }

    public static BarberStaffMembership Create(Guid userId, Guid barberProfileId, StaffRole role)
    {
        return new BarberStaffMembership { UserId = userId, BarberProfileId = barberProfileId, Role = role };
    }
}
