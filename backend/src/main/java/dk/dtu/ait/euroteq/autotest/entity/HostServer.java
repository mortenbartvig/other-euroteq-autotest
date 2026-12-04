package dk.dtu.ait.euroteq.autotest.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "host_servers")
@Getter
@Setter
@NoArgsConstructor
public class HostServer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String url;

    /** Institution this server belongs to (e.g. dtu.dk); links a home server and a host server of the same institution. */
    @Column
    private String institution;

    @Column(nullable = false)
    private String enrollmentPath = "/persons/{personId}/associations";

    // "BROKER" = full inteken-ontvanger broker flow (default — DIRECT mode removed)
    @Column
    private String enrollmentMode = "BROKER";

    // Extra OAuth scope for BROKER mode (inteken-ontvanger prepends "openid " to this).
    // Use space-separated scopes, e.g. "offline_access email dtu.dk/persons".
    @Column
    private String brokerScope = "offline_access";

    @Column
    private String basicAuthUsername;

    @Column
    private String basicAuthPassword;

    @Column(columnDefinition = "BOOLEAN DEFAULT FALSE")
    private boolean offline = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id", nullable = false)
    private AppUser owner;

    @OneToMany(mappedBy = "hostServer", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Offering> offerings = new ArrayList<>();

    @OneToMany(mappedBy = "hostServer", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Result> results = new ArrayList<>();
}
