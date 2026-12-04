package dk.dtu.ait.euroteq.autotest.entity;

import java.util.Set;

/**
 * What a test run was limited to. A null field means "everything", which is also what runs
 * started before this selection existed have.
 *
 * @param testCases the test cases to run, prerequisites included
 * @param pairs     the home → host server combinations to test, as "homeServerId:hostServerId"
 */
public record RunSelection(Set<TestCase> testCases, Set<String> pairs) {

    public static final RunSelection ALL = new RunSelection(null, null);

    public static String pairKey(Long homeServerId, Long hostServerId) {
        return homeServerId + ":" + hostServerId;
    }

    public boolean includes(TestCase testCase) {
        return testCases == null || testCases.contains(testCase);
    }

    public boolean includesPair(Long homeServerId, Long hostServerId) {
        return pairs == null || pairs.contains(pairKey(homeServerId, hostServerId));
    }
}
