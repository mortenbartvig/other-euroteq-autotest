package dk.dtu.ait.euroteq.autotest.entity;

import dk.dtu.ait.euroteq.autotest.converter.RunSelectionConverter;
import org.junit.jupiter.api.Test;

import java.util.EnumSet;
import java.util.List;
import java.util.Set;

import static dk.dtu.ait.euroteq.autotest.entity.TestCase.*;
import static org.junit.jupiter.api.Assertions.*;

class RunSelectionTest {

    @Test
    void gradeTransferBringsAssociationStateAndEnrollment() {
        assertEquals(EnumSet.of(ENROLLMENT, ASSOCIATION_STATE, GRADE_TRANSFER),
                TestCase.withPrerequisites(List.of(GRADE_TRANSFER)));
    }

    @Test
    void boundaryChecksNeedNothing() {
        assertEquals(EnumSet.of(INVALID_BASIC_AUTH, MISSING_OFFERING_DATA),
                TestCase.withPrerequisites(List.of(INVALID_BASIC_AUTH, MISSING_OFFERING_DATA)));
    }

    @Test
    void nullFieldsMeanEverything() {
        assertTrue(RunSelection.ALL.includes(CANCELLATION));
        assertTrue(RunSelection.ALL.includesPair(1L, 2L));
    }

    @Test
    void converterRoundTrip() {
        RunSelectionConverter converter = new RunSelectionConverter();
        RunSelection selection = new RunSelection(EnumSet.of(ENROLLMENT, CANCELLATION), Set.of("1:2", "2:1"));
        RunSelection read = converter.convertToEntityAttribute(converter.convertToDatabaseColumn(selection));
        assertEquals(selection, read);
        assertTrue(read.includesPair(2L, 1L));
        assertFalse(read.includesPair(1L, 1L));
        assertFalse(read.includes(GRADE_TRANSFER));

        // old runs have NULL in the column
        assertEquals(RunSelection.ALL, converter.convertToEntityAttribute(null));
        // setup only: an empty set is kept, not turned into "everything"
        RunSelection setupOnly = converter.convertToEntityAttribute(
                converter.convertToDatabaseColumn(new RunSelection(EnumSet.noneOf(TestCase.class), null)));
        assertFalse(setupOnly.includes(ENROLLMENT));
        assertTrue(setupOnly.includesPair(5L, 6L));
    }
}
