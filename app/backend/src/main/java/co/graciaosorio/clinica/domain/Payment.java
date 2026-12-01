package co.graciaosorio.clinica.domain;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

@Entity
@Table(name = "payment")
public class Payment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "plan_id")
    private TreatmentPlan plan;

    @Column(name = "paid_on", nullable = false)
    private LocalDate paidOn;

    @Column(nullable = false)
    private String concept;

    @Column(nullable = false)
    private long amount;

    @Column(nullable = false)
    private PaymentMethod method;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "agreed_total")
    private Long agreedTotal;
    @Column(name = "balance_before")
    private Long balanceBefore;

    public void snapshotBalance(long agreedTotal, long balanceBefore) {
        this.agreedTotal = agreedTotal;
        this.balanceBefore = balanceBefore;
    }

    public Long getAgreedTotal() { return agreedTotal; }
    public Long getBalanceBefore() { return balanceBefore; }

    protected Payment() {
    }

    public Payment(TreatmentPlan plan, LocalDate paidOn, String concept, long amount, PaymentMethod method) {
        this.plan = plan;
        this.paidOn = paidOn;
        this.concept = concept;
        this.amount = amount;
        this.method = method;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public TreatmentPlan getPlan() { return plan; }
    public LocalDate getPaidOn() { return paidOn; }
    public String getConcept() { return concept; }
    public long getAmount() { return amount; }
    public PaymentMethod getMethod() { return method; }
}
