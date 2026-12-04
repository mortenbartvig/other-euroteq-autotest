package dk.dtu.ait.euroteq.autotest.dto;

import dk.dtu.ait.euroteq.autotest.entity.TestCase;

import java.util.List;
import java.util.Set;

/**
 * Body of POST /api/test-runs. Both fields are optional: null means "everything".
 *
 * @param testCases test cases to run; their prerequisites are added automatically
 * @param pairs     home → host server combinations to test
 */
public record StartTestRunRequest(Set<TestCase> testCases, List<ServerPair> pairs) {

    public record ServerPair(Long homeServerId, Long hostServerId) {}
}
