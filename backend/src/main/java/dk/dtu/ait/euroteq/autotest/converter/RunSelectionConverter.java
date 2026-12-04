package dk.dtu.ait.euroteq.autotest.converter;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import dk.dtu.ait.euroteq.autotest.entity.RunSelection;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/** Stores a {@link RunSelection} as JSON; NULL (runs from before selections existed) reads as "everything". */
@Converter
public class RunSelectionConverter implements AttributeConverter<RunSelection, String> {

    private static final ObjectMapper mapper = new ObjectMapper();

    @Override
    public String convertToDatabaseColumn(RunSelection attribute) {
        if (attribute == null) return null;
        try {
            return mapper.writeValueAsString(attribute);
        } catch (JsonProcessingException e) {
            throw new RuntimeException("Failed to serialize run selection", e);
        }
    }

    @Override
    public RunSelection convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.isBlank()) return RunSelection.ALL;
        try {
            return mapper.readValue(dbData, RunSelection.class);
        } catch (JsonProcessingException e) {
            throw new RuntimeException("Failed to deserialize run selection", e);
        }
    }
}
