package com.aitisiflow.api.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "protocol_sequences")
public class ProtocolSequenceEntity {

    @Id
    @Column(name = "seq_year")
    private Integer year;

    @Column(name = "last_number", nullable = false)
    private int lastNumber = 0;

    public ProtocolSequenceEntity() {}

    public ProtocolSequenceEntity(Integer year, int lastNumber) {
        this.year = year;
        this.lastNumber = lastNumber;
    }

    public Integer getYear() { return year; }
    public void setYear(Integer year) { this.year = year; }
    public int getLastNumber() { return lastNumber; }
    public void setLastNumber(int lastNumber) { this.lastNumber = lastNumber; }
}
