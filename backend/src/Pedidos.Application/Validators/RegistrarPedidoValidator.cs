using FluentValidation;
using Pedidos.Application.Dtos;

namespace Pedidos.Application.Validators;

public class RegistrarPedidoValidator : AbstractValidator<RegistrarPedidoSolicitud>
{
    public const int MaxLineas = 30;
    public const int MaxCantidad = 24;

    public RegistrarPedidoValidator()
    {
        RuleFor(x => x.Asesora).NotEmpty().WithMessage("Ingresa el código de la asesora.")
            .Matches(@"^AS-\d{5}$").WithMessage("Usa el formato AS- seguido de 5 dígitos.")
            .OverridePropertyName("asesora");

        RuleFor(x => x.Lineas).NotEmpty().WithMessage("Agrega al menos una línea.")
            .Must(l => l!.Count <= MaxLineas).WithMessage($"Máximo {MaxLineas} líneas por pedido.")
            .OverridePropertyName("lineas");

        RuleForEach(x => x.Lineas).ChildRules(linea =>
        {
            linea.RuleFor(l => l.Producto).NotEmpty().WithMessage("Ingresa el código del producto.")
                .OverridePropertyName("producto");
            linea.RuleFor(l => l.Cantidad).InclusiveBetween(1, MaxCantidad)
                .WithMessage($"La cantidad debe ser un entero de 1 a {MaxCantidad}.")
                .OverridePropertyName("cantidad");
        }).OverridePropertyName("lineas");
    }
}
