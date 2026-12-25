# Grades a finished task in its own container, next to an untouched copy of the sample project.
FROM ai-radar-library:1
RUN cp -a /app /pristine
COPY grade.ts test.sh /tests/
RUN chmod +x /tests/test.sh
