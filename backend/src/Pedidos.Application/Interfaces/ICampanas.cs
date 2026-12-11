using Pedidos.Domain.Entidades;

namespace Pedidos.Application.Interfaces;

public interface ICampanas
{
    Campana? VigenteEn(DateTime instanteUtc);
}
