package dk.dtu.ait.euroteq.autotest.dto;

import dk.dtu.ait.euroteq.autotest.entity.TestCase;

import java.util.List;

/** What can be selected when starting a test run: the test cases and all home and host servers. */
public record TestRunOptionsDto(List<TestCaseOption> testCases, List<ServerOption> homeServers,
                                List<ServerOption> hostServers) {

    public record TestCaseOption(TestCase id, String label, String description, List<TestCase> requires) {}

    /** count = number of test users (home server) or offerings (host server). */
    public record ServerOption(Long id, String name, String institution, boolean offline, int count) {}
}
