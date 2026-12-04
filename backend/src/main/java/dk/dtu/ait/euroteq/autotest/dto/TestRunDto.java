package dk.dtu.ait.euroteq.autotest.dto;

import dk.dtu.ait.euroteq.autotest.entity.RunSelection;
import dk.dtu.ait.euroteq.autotest.entity.TestCase;
import dk.dtu.ait.euroteq.autotest.entity.TestRun;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
public class TestRunDto {

    private Long id;
    private Instant startedAt;
    private Instant completedAt;
    private String startedBy;
    private TestRun.Status status;
    private int totalResults;
    private String statusMessage;
    private boolean simulated;
    /** Selected test cases, or null if the run covered all of them. */
    private List<TestCase> selectedTestCases;
    /** Number of selected home → host combinations, or null if the run covered all of them. */
    private Integer selectedPairCount;

    public static TestRunDto from(TestRun run) {
        TestRunDto dto = new TestRunDto();
        dto.setId(run.getId());
        dto.setStartedAt(run.getStartedAt());
        dto.setCompletedAt(run.getCompletedAt());
        dto.setStartedBy(run.getStartedBy().getUsername());
        dto.setStatus(run.getStatus());
        dto.setTotalResults(run.getResults().size());
        dto.setStatusMessage(run.getStatusMessage());
        dto.setSimulated(run.isSimulated());
        RunSelection selection = run.getSelection() != null ? run.getSelection() : RunSelection.ALL;
        if (selection.testCases() != null) {
            dto.setSelectedTestCases(selection.testCases().stream().sorted().toList());
        }
        if (selection.pairs() != null) {
            dto.setSelectedPairCount(selection.pairs().size());
        }
        return dto;
    }
}
