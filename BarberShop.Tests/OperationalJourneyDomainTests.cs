using BarberShop.Domain.Entities;
using BarberShop.Domain.Enums;

namespace BarberShop.Tests;

public class OperationalJourneyDomainTests
{
    [Fact]
    public void Open_cria_jornada_ativa_com_caixa_inicial_em_duas_casas()
    {
        var journey = OperationalJourney.Open(Guid.NewGuid(), Guid.NewGuid(), 100.505m, " Caixa conferido ");

        Assert.Equal(OperationalJourneyStatus.Active, journey.Status);
        Assert.Equal(100.51m, journey.OpeningCashAmount);
        Assert.Equal("Caixa conferido", journey.OpeningNotes);
    }

    [Fact]
    public void Open_rejeita_caixa_inicial_negativo()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            OperationalJourney.Open(Guid.NewGuid(), Guid.NewGuid(), -0.01m, null));
    }

    [Theory]
    [InlineData(OperationalCashMovementType.Entry)]
    [InlineData(OperationalCashMovementType.Withdrawal)]
    public void Create_movimento_aceita_somente_tipos_do_mvp(OperationalCashMovementType type)
    {
        var movement = OperationalCashMovement.Create(Guid.NewGuid(), type, 50.005m, "Reforço", Guid.NewGuid());

        Assert.Equal(type, movement.Type);
        Assert.Equal(50.01m, movement.Amount);
    }

    [Fact]
    public void Create_movimento_rejeita_valor_nao_positivo_ou_descricao_vazia()
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            OperationalCashMovement.Create(Guid.NewGuid(), OperationalCashMovementType.Entry, 0, "Reforço", Guid.NewGuid()));
        Assert.Throws<ArgumentException>(() =>
            OperationalCashMovement.Create(Guid.NewGuid(), OperationalCashMovementType.Entry, 1, " ", Guid.NewGuid()));
    }
}
