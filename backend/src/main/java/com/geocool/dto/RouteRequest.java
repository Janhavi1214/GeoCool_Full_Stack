package com.geocool.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

/** Speed, mileage and fuel price are optional; the Python engine falls back to 60 km/h, 15 km/l, Rs 105/l. */
public record RouteRequest(
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double startLat,
        @NotNull @DecimalMin("-180") @DecimalMax("180") Double startLon,
        @NotNull @DecimalMin("-90") @DecimalMax("90") Double endLat,
        @NotNull @DecimalMin("-180") @DecimalMax("180") Double endLon,
        @DecimalMin("5") @DecimalMax("200") Double speedKmh,
        @DecimalMin("1") @DecimalMax("100") Double mileageKmpl,
        @DecimalMin("1") @DecimalMax("1000") Double fuelPricePerL) {
}
