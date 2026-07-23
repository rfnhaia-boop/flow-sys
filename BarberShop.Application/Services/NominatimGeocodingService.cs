using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json.Serialization;
using BarberShop.Application.Interfaces;

namespace BarberShop.Application.Services;

public class NominatimGeocodingService(HttpClient httpClient) : IGeocodingService
{
    public async Task<(double Latitude, double Longitude)?> GeocodeAsync(string address, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(address)) return null;

        try
        {
            httpClient.DefaultRequestHeaders.UserAgent.Clear();
            httpClient.DefaultRequestHeaders.UserAgent.ParseAdd("FlowBarbershop/1.0");

            var url = $"https://nominatim.openstreetmap.org/search?q={Uri.EscapeDataString(address)}&format=json&limit=1&countrycodes=br";
            var results = await httpClient.GetFromJsonAsync<List<NominatimResult>>(url, ct);
            var first = results?.FirstOrDefault();
            if (first == null) return null;

            if (!double.TryParse(first.Lat, NumberStyles.Float, CultureInfo.InvariantCulture, out var lat)) return null;
            if (!double.TryParse(first.Lon, NumberStyles.Float, CultureInfo.InvariantCulture, out var lon)) return null;

            return (lat, lon);
        }
        catch
        {
            return null;
        }
    }

    private class NominatimResult
    {
        [JsonPropertyName("lat")]
        public string Lat { get; set; } = "";
        [JsonPropertyName("lon")]
        public string Lon { get; set; } = "";
    }
}
