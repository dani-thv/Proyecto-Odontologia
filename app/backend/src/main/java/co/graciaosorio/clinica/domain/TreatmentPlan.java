package co.graciaosorio.clinica.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

/** Tratamiento de un paciente con su costo total; se paga por abonos. */
@Entity
@Table(name = "treatment_plan")
public class TreatmentPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "patient_id")
    private Patient patient;

    @Column(nullable = false)
    private String concept;

    @Column(name = "total_cost", nullable = false)
    private long totalCost;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @OneToMany(mappedBy = "plan", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("paidOn ASC, id ASC")
    private List<Payment> payments = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "treatment_id")
    private Treatment treatment;
    @Column(name = "starts_on")
    private LocalDate startsOn;
    @Column(name = "estimated_end")
    private LocalDate estimatedEnd;
    @Column(name = "estimated_sessions")
    private Integer estimatedSessions;
    @Column(name = "session_minutes")
    private Integer sessionMinutes;
    private String frequency;
    @Column(name = "sessions_per_period")
    private Integer sessionsPerPeriod;
    @Column(name = "manual_end")
    private Boolean manualEnd;
    private String status = "active";

    public void schedule(Treatment treatment, LocalDate startsOn, LocalDate estimatedEnd, int sessions) {
        this.treatment = treatment;
        this.startsOn = startsOn;
        this.estimatedEnd = estimatedEnd;
        this.estimatedSessions = sessions;
        this.sessionMinutes = treatment.getDefaultDurationMin();
    }

    public void updateProgress(String status, Integer estimatedSessions) {
        this.status = status;
        if (estimatedSessions != null) this.estimatedSessions = estimatedSessions;
    }

    public void updateAgreement(LocalDate start, LocalDate end, String frequency, Integer perPeriod,
                                Boolean manualEnd, Long totalCost) {
        this.startsOn = start;
        this.estimatedEnd = end;
        this.frequency = frequency;
        this.sessionsPerPeriod = perPeriod;
        this.manualEnd = manualEnd;
        if (totalCost != null) this.totalCost = totalCost;
    }

    public String getFrequency() { return frequency; }
    public Integer getSessionsPerPeriod() { return sessionsPerPeriod; }
    public Boolean getManualEnd() { return manualEnd; }

    public Treatment getTreatment() { return treatment; }
    public LocalDate getStartsOn() { return startsOn; }
    public LocalDate getEstimatedEnd() { return estimatedEnd; }
    public Integer getEstimatedSessions() { return estimatedSessions; }
    public Integer getSessionMinutes() { return sessionMinutes; }
    public String getStatus() { return status; }

    protected TreatmentPlan() {
    }

    public TreatmentPlan(Patient patient, String concept, long totalCost) {
        this.patient = patient;
        this.concept = concept;
        this.totalCost = totalCost;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public long totalPaid() {
        return payments.stream().mapToLong(Payment::getAmount).sum();
    }

    public long pending() {
        return totalCost - totalPaid();
    }

    public Payment addPayment(Payment payment) {
        payments.add(payment);
        return payment;
    }

    public Long getId() { return id; }
    public Patient getPatient() { return patient; }
    public String getConcept() { return concept; }
    public long getTotalCost() { return totalCost; }
    public List<Payment> getPayments() { return payments; }
}
