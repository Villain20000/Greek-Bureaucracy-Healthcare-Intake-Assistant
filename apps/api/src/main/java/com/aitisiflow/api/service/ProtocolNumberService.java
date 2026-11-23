package com.aitisiflow.api.service;

import com.aitisiflow.api.entity.ProtocolSequenceEntity;
import com.aitisiflow.api.repository.ProtocolSequenceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Year;

@Service
public class ProtocolNumberService {

    private final ProtocolSequenceRepository sequenceRepository;

    public ProtocolNumberService(ProtocolSequenceRepository sequenceRepository) {
        this.sequenceRepository = sequenceRepository;
    }

    @Transactional
    public String nextProtocolNumber() {
        int year = Year.now().getValue();
        ProtocolSequenceEntity seq = sequenceRepository.findByYearForUpdate(year)
                .orElseGet(() -> sequenceRepository.save(new ProtocolSequenceEntity(year, 0)));
        int next = seq.getLastNumber() + 1;
        seq.setLastNumber(next);
        sequenceRepository.save(seq);
        return String.format("GR-%d-%05d", year, next);
    }
}
