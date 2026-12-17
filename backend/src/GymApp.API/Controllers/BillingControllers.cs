using GymApp.Application.Common.Models;
using GymApp.Application.Features.Billing;
using GymApp.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymApp.API.Controllers;

[Authorize]
[Route("api/subscriptions")]
public class SubscriptionsController(ISubscriptionService subscriptions) : BaseApiController
{
    // ------------------------------------------------------------ member

    /// <summary>Current membership, remaining days and renewal alert.</summary>
    [Authorize(Roles = Roles.Member)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<MySubscriptionStatusDto>>> GetMyStatus(CancellationToken ct) =>
        OkResponse(await subscriptions.GetMyStatusAsync(ct));

    [Authorize(Roles = Roles.Member)]
    [HttpGet("me/history")]
    public async Task<ActionResult<ApiResponse<List<SubscriptionDto>>>> GetMyHistory(CancellationToken ct) =>
        OkResponse(await subscriptions.GetMyHistoryAsync(ct));

    /// <summary>Request a new subscription / renewal. It stays Pending until the gym confirms payment.</summary>
    [Authorize(Roles = Roles.Member)]
    [HttpPost("me")]
    public async Task<ActionResult<ApiResponse<SubscriptionDto>>> RequestSubscription(RequestSubscriptionRequest request, CancellationToken ct) =>
        OkResponse(await subscriptions.RequestAsync(request, ct), "Subscription request submitted. It will be activated once payment is confirmed.");

    // ------------------------------------------------------------ admin

    [Authorize(Roles = Roles.Admin)]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<SubscriptionDto>>>> GetAll([FromQuery] SubscriptionQuery query, CancellationToken ct) =>
        OkResponse(await subscriptions.GetAllAsync(query, ct));

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<SubscriptionDto>>> GetById(int id, CancellationToken ct) =>
        OkResponse(await subscriptions.GetByIdAsync(id, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<SubscriptionDto>>> Create(CreateSubscriptionRequest request, CancellationToken ct)
    {
        var dto = await subscriptions.CreateAsync(request, ct);
        return CreatedResponse(nameof(GetById), new { id = dto.Id }, dto, "Subscription created.");
    }

    [Authorize(Roles = Roles.Admin)]
    [HttpPost("{id:int}/activate")]
    public async Task<ActionResult<ApiResponse<SubscriptionDto>>> Activate(int id, [FromBody] ActivateSubscriptionRequest? request, CancellationToken ct) =>
        OkResponse(await subscriptions.ActivateAsync(id, request ?? new ActivateSubscriptionRequest(), ct), "Subscription activated.");

    [Authorize(Roles = Roles.Admin)]
    [HttpPost("{id:int}/renew")]
    public async Task<ActionResult<ApiResponse<SubscriptionDto>>> Renew(int id, RenewSubscriptionRequest request, CancellationToken ct) =>
        OkResponse(await subscriptions.RenewAsync(id, request, ct), "Subscription renewed.");

    [Authorize(Roles = Roles.Admin)]
    [HttpPost("{id:int}/cancel")]
    public async Task<ActionResult<ApiResponse<SubscriptionDto>>> Cancel(int id, [FromBody] CancelSubscriptionRequest? request, CancellationToken ct) =>
        OkResponse(await subscriptions.CancelAsync(id, request ?? new CancelSubscriptionRequest(), ct), "Subscription cancelled.");
}

[Authorize]
[Route("api/payments")]
public class PaymentsController(IPaymentService payments) : BaseApiController
{
    [Authorize(Roles = Roles.Member)]
    [HttpGet("me")]
    public async Task<ActionResult<ApiResponse<PagedResult<PaymentDto>>>> GetMine([FromQuery] QueryParameters query, CancellationToken ct) =>
        OkResponse(await payments.GetMyPaymentsAsync(query, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<PagedResult<PaymentDto>>>> GetAll([FromQuery] PaymentQuery query, CancellationToken ct) =>
        OkResponse(await payments.GetAllAsync(query, ct));

    [Authorize(Roles = Roles.Admin)]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<PaymentDto>>> Create(CreatePaymentRequest request, CancellationToken ct) =>
        OkResponse(await payments.CreateAsync(request, ct), "Payment recorded.");

    [Authorize(Roles = Roles.Admin)]
    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<ApiResponse<PaymentDto>>> UpdateStatus(int id, UpdatePaymentStatusRequest request, CancellationToken ct) =>
        OkResponse(await payments.UpdateStatusAsync(id, request.Status, ct), "Payment updated.");
}
