package dk.dtu.ait.euroteq.autotest.config;

import dk.dtu.ait.euroteq.autotest.entity.TestRun;
import dk.dtu.ait.euroteq.autotest.repository.TestRunRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;

/**
 * Runs execute in memory, so a run still PENDING or RUNNING at startup was cut off by a restart
 * (e.g. a redeploy) and will never finish. Mark it FAILED; otherwise it blocks every new run.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StaleTestRunCleanup {

    private final TestRunRepository testRunRepository;

    @EventListener(ApplicationReadyEvent.class)
    public void failInterruptedRuns() {
        for (TestRun.Status status : List.of(TestRun.Status.PENDING, TestRun.Status.RUNNING)) {
            for (TestRun run : testRunRepository.findByStatus(status)) {
                run.setStatus(TestRun.Status.FAILED);
                run.setStatusMessage("Interrupted by a backend restart");
                if (run.getCompletedAt() == null) {
                    run.setCompletedAt(Instant.now());
                }
                testRunRepository.save(run);
                log.warn("Marked test run {} as FAILED: it was {} when the backend restarted", run.getId(), status);
            }
        }
    }
}
