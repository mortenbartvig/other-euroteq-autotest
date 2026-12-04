package dk.dtu.ait.euroteq.autotest.entity;

import java.util.Collection;
import java.util.EnumSet;
import java.util.Set;

/**
 * The test cases a run can be limited to. Setup (token + POST /persons/me) always runs.
 * A test case can need others to run first; {@link #withPrerequisites} adds them.
 */
public enum TestCase {
    ENROLLMENT("Enrollment",
            "Enroll through the broker, including the always-denied and academic level checks."),
    DUPLICATE_ENROLLMENT("Duplicate enrollment",
            "Enroll a second time for the same offering; the home server must deny it."),
    ASSOCIATION_STATE("Association state",
            "PATCH remoteState=associated on the association and check that it was saved."),
    GRADE_TRANSFER("Grade transfer",
            "PATCH each result configured on the host server and check that the fields were saved."),
    CANCELLATION("Cancellation",
            "Cancel the association, check that it was saved, and check that a canceled association cannot be updated."),
    INVALID_BASIC_AUTH("Invalid Basic Auth",
            "Call the host server's /api/start with a wrong Basic Auth password; it must be rejected."),
    MISSING_OFFERING_DATA("Missing offering data",
            "Call the host server's /api/start with an empty offering; it must be rejected.");

    private final String label;
    private final String description;

    TestCase(String label, String description) {
        this.label = label;
        this.description = description;
    }

    public String getLabel() { return label; }

    public String getDescription() { return description; }

    /** The test cases that must run before this one (directly). */
    public Set<TestCase> requires() {
        return switch (this) {
            case DUPLICATE_ENROLLMENT, ASSOCIATION_STATE, CANCELLATION -> EnumSet.of(ENROLLMENT);
            case GRADE_TRANSFER -> EnumSet.of(ASSOCIATION_STATE);
            default -> EnumSet.noneOf(TestCase.class);
        };
    }

    /** The selected test cases plus everything they need, directly or indirectly. */
    public static EnumSet<TestCase> withPrerequisites(Collection<TestCase> selected) {
        EnumSet<TestCase> result = EnumSet.noneOf(TestCase.class);
        for (TestCase tc : selected) addWithPrerequisites(tc, result);
        return result;
    }

    private static void addWithPrerequisites(TestCase tc, EnumSet<TestCase> into) {
        if (into.add(tc)) {
            for (TestCase r : tc.requires()) addWithPrerequisites(r, into);
        }
    }
}
