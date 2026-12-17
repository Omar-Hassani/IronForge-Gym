using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;

namespace GymApp.Application.Common.Models;

/// <summary>Base query string parameters for list endpoints (pagination, search, sorting).</summary>
public class QueryParameters
{
    private const int MaxPageSize = 100;
    private int _pageSize = 10;
    private int _pageNumber = 1;

    public int PageNumber
    {
        get => _pageNumber;
        set => _pageNumber = value < 1 ? 1 : value;
    }

    public int PageSize
    {
        get => _pageSize;
        set => _pageSize = value < 1 ? 10 : Math.Min(value, MaxPageSize);
    }

    public string? Search { get; set; }
    public string? SortBy { get; set; }

    /// <summary>"asc" (default) or "desc".</summary>
    public string? SortDirection { get; set; }

    public bool IsDescending => string.Equals(SortDirection, "desc", StringComparison.OrdinalIgnoreCase);
}

public class PagedResult<T>
{
    public IReadOnlyList<T> Items { get; init; } = [];
    public int PageNumber { get; init; }
    public int PageSize { get; init; }
    public int TotalCount { get; init; }
    public int TotalPages => PageSize == 0 ? 0 : (int)Math.Ceiling(TotalCount / (double)PageSize);
    public bool HasPreviousPage => PageNumber > 1;
    public bool HasNextPage => PageNumber < TotalPages;

    public PagedResult<TOut> Map<TOut>(Func<T, TOut> selector) => new()
    {
        Items = Items.Select(selector).ToList(),
        PageNumber = PageNumber,
        PageSize = PageSize,
        TotalCount = TotalCount
    };
}

public static class QueryableExtensions
{
    public static async Task<PagedResult<T>> ToPagedResultAsync<T>(
        this IQueryable<T> query, int pageNumber, int pageSize, CancellationToken ct = default)
    {
        var total = await query.CountAsync(ct);
        var items = await query.Skip((pageNumber - 1) * pageSize).Take(pageSize).ToListAsync(ct);
        return new PagedResult<T> { Items = items, PageNumber = pageNumber, PageSize = pageSize, TotalCount = total };
    }

    public static Task<PagedResult<T>> ToPagedResultAsync<T>(
        this IQueryable<T> query, QueryParameters p, CancellationToken ct = default) =>
        query.ToPagedResultAsync(p.PageNumber, p.PageSize, ct);

    /// <summary>
    /// Applies sorting using a whitelist of allowed sort keys (prevents sorting on arbitrary/unsafe members).
    /// </summary>
    public static IQueryable<T> ApplySort<T>(
        this IQueryable<T> query,
        QueryParameters p,
        IReadOnlyDictionary<string, Expression<Func<T, object>>> sortMap,
        Expression<Func<T, object>> defaultSort,
        bool defaultDescending = false)
    {
        if (!string.IsNullOrWhiteSpace(p.SortBy) &&
            sortMap.TryGetValue(p.SortBy.Trim().ToLowerInvariant(), out var selector))
        {
            return p.IsDescending ? query.OrderByDescending(selector) : query.OrderBy(selector);
        }

        return defaultDescending ? query.OrderByDescending(defaultSort) : query.OrderBy(defaultSort);
    }
}
