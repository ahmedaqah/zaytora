namespace Numinds.Api.Models.Dtos;

// Mirrors src/types/api.ts -> OrderDto.
public class OrderDto
{
    public string Id { get; set; } = string.Empty;
    public string InvitationId { get; set; } = string.Empty;
    // The customer-template copy this order pays for (its slug), when it is one.
    public string? PrivateSlug { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public bool QrEnabled { get; set; }
    public int? QrGuestCount { get; set; }
    public bool GiftFeeCoverage { get; set; }
    public string? PromoCodeUsed { get; set; }
    public string? Country { get; set; }
    public decimal AmountUsd { get; set; }
    public string Currency { get; set; } = "USD";
    public decimal ConvertedAmount { get; set; }
    public string PaymentStatus { get; set; } = "pending";
    // "bank" (manual transfer, admin confirms) | "card" (Netloopers, confirmed by its webhook)
    public string PaymentMethod { get; set; } = "bank";
    public string? AdminNote { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? PaidAt { get; set; }
    public DateTime? ReminderSentAt { get; set; }

    // Denormalized for the admin orders table, same reasoning as
    // InvitationSummaryDto — avoids a second round trip per row.
    public string? InvitationEditUrl { get; set; }
    public string? TemplateCode { get; set; }
}

// POST /api/orders — creates a pending order for one invitation. The server
// computes AmountUsd itself from PricingSettings + any promo code; Currency/
// ConvertedAmount are only what was shown to the customer, for the receipt.
public class CreateOrderRequest
{
    public string InvitationId { get; set; } = string.Empty;
    // Set instead of InvitationId when the order pays for a customer-template copy (its slug).
    public string? PrivateSlug { get; set; }
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public bool EnableQrEntry { get; set; }
    public int? QrGuestCount { get; set; }
    public bool EnableGifts { get; set; }
    public bool GiftFeeCoverage { get; set; }
    public string? PromoCode { get; set; }
    // The country/region the customer picked at checkout — resolves which
    // PaymentAccount they're shown (see
    // PaymentSettingsController.ResolveForCountryAsync); falls back to the
    // "INTL" account when null or unconfigured.
    public string? Country { get; set; }
    public string Currency { get; set; } = "USD";
    public decimal ConvertedAmount { get; set; }
}

// The full response to POST /api/orders — bundles the receiving-account
// details in with the created order so the confirmation screen can render
// immediately, no second request needed.
public class OrderCreatedResponse
{
    public OrderDto Order { get; set; } = new();
    public PaymentAccountDto PaymentSettings { get; set; } = new();
    // True when the customer's country has card payment on (admin payment settings) and the gateway key is
    // configured -- the confirmation screen then offers "pay by card" above the bank transfer.
    public bool CardPaymentAvailable { get; set; }
    // Whether the bank-transfer details are offered for this order's country (admin payment settings).
    public bool BankTransferAvailable { get; set; } = true;
}

// POST /api/orders/{id}/pay-card -- where to send the customer to pay.
public class CardCheckoutResponse
{
    public string CheckoutUrl { get; set; } = string.Empty;
}

public class UpdateOrderStatusRequest
{
    public string Status { get; set; } = string.Empty; // "paid" | "failed"
    public string? AdminNote { get; set; }
}

// GET /api/orders/promo-code/{code} — lets checkout's "تحقق" button confirm
// a code (platform-wide or a specific partner's) is real before the order is
// actually placed. DiscountType/Value are only populated when Valid.
public class PromoCodeCheckDto
{
    public bool Valid { get; set; }
    public string? DiscountType { get; set; }
    public decimal? DiscountValue { get; set; }
}
