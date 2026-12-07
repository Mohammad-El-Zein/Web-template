package in.MoProjekt.foodweb.service;

import java.util.List;

import in.MoProjekt.foodweb.entity.ReservationEntity;
import in.MoProjekt.foodweb.io.ReservationRequest;
import in.MoProjekt.foodweb.io.ReservationResponse;
import in.MoProjekt.foodweb.io.ReservationSlotsResponse;

public interface ReservationService {

    ReservationSlotsResponse getSlots(String date);

    ReservationResponse createReservation(ReservationRequest request);

    // Admin: from/to "yyyy-MM-dd" (Standard heute bis heute + 60), status optional
    List<ReservationEntity> readReservations(String from, String to, String status);

    ReservationEntity updateStatus(String id, String status);

    void deleteReservation(String id);
}
