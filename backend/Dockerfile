# Builds and runs the CourtIQ backend on any container host (Render, Railway, Fly.io, a VPS...).
# Settings come from environment variables: DB_URL, DB_USERNAME, DB_PASSWORD, PORT, UPLOADS_DIR, CORS_ORIGINS.

# 1. Build the jar with the Maven wrapper (tests run separately, in development).
FROM eclipse-temurin:17-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -q dependency:go-offline
COPY src src
RUN ./mvnw -q package -DskipTests

# 2. Run it on a small Java runtime image.
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
ENV PORT=8080 UPLOADS_DIR=/data/uploads
RUN mkdir -p /data/uploads
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
