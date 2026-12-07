package in.MoProjekt.foodweb.repository;

import java.util.Collection;
import java.util.List;

import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.repository.MongoRepository;
import org.springframework.data.mongodb.repository.Query;
import org.springframework.stereotype.Repository;

import in.MoProjekt.foodweb.entity.ReservationEntity;

@Repository
public interface ReservationRepository extends MongoRepository<ReservationEntity, String> {

    List<ReservationEntity> findByDateAndStatusIn(String date, Collection<String> statuses);

    // Datum ist "yyyy-MM-dd", der Textvergleich entspricht also der Datumsreihenfolge (from und to inklusive)
    @Query("{ 'date': { '$gte': ?0, '$lte': ?1 } }")
    List<ReservationEntity> findInDateRange(String from, String to, Sort sort);
}
