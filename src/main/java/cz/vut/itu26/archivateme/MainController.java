package cz.vut.itu26.archivateme;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Paths;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class MainController {
    public MainController() {
        var path = Paths.get("./db");
        if (!Files.exists(path)) {
            try {
                Files.createDirectories(path);
            } catch (IOException e) {
                throw new RuntimeException("Failed to create data directory");
            }
        }
    }

    @GetMapping("/load/{file}")
    ResponseEntity<String> loadFile(@PathVariable String file) {
        var path = Paths.get("./db/", file);

        if (!Files.exists(path)) {
            try {
                Files.createFile(path);
            } catch (IOException e) {
                return ResponseEntity.internalServerError()
                        .body("Failed to create DB directory: " + e.getMessage());
            }
        }

        try {
            var data = new String(Files.readAllBytes(path));
            return ResponseEntity.ok(data);
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to read file: " + e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Unexpected error: " + e.getMessage());
        }
    }

    @PostMapping("/save/{file}")
    ResponseEntity<String> saveFile(@PathVariable String file, @RequestBody String data) {
        var path = Paths.get("./db", file);

        try {
            Files.write(path, data.getBytes());
            return ResponseEntity.ok("File saved successfully");
        } catch (IOException e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to save file: " + e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Unexpected error: " + e.getMessage());
        }
    }
}
