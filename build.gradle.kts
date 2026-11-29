plugins {
	java
	id("org.springframework.boot") version "4.1.1"
	id("io.spring.dependency-management") version "1.1.7"
    id("com.diffplug.spotless") version "8.10.4"
}

group = "cz.vut.itu26"
version = "0.0.1"

spotless {
    java {
        googleJavaFormat().aosp()
    }
}

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(25)
	}
}

repositories {
	mavenCentral()
}

dependencies {
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-security")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.withType<Test> {
	useJUnitPlatform()
}


val frontendOutputDir = layout.buildDirectory.dir("generated/frontend")

val buildFrontend by tasks.registering(Exec::class) {
    group = "build"
    description = "Builds the frontend using Deno in src/frontend"
    outputs.dir(frontendOutputDir)

    workingDir = file("src/frontend")

    if (org.gradle.internal.os.OperatingSystem.current().isWindows) {
        commandLine("cmd", "/c", "deno", "run", "build")
    } else {
        commandLine("deno", "run", "build")
    }
}

sourceSets {
    main {
        resources.srcDir(frontendOutputDir)
    }
}

tasks.processResources {
    dependsOn(buildFrontend)
}

tasks.named<org.springframework.boot.gradle.tasks.run.BootRun>("bootRun") {
    classpath = files(frontendOutputDir, sourceSets.main.get().runtimeClasspath)
}

tasks.bootJar {
    dependsOn(buildFrontend)
}
