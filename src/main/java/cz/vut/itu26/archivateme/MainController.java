package cz.vut.itu26.archivateme;

import java.nio.file.Files;
import java.nio.file.Paths;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class MainController {
    public MainController() {
        var path = Paths.get("./db");
        if (!Files.exists(path)) {
            try {
                Files.createDirectories(path);
            } catch (Exception e) {
                throw new RuntimeException("Failed to create data directory");
            }
        }
    }

    @GetMapping("/load")
    ResponseEntity<String> loadFile(@RequestParam("path") String pathParam) {

        var path = Paths.get("./db", pathParam);

        if (!Files.exists(path)) {
            return ResponseEntity.notFound().build();
        }

        try {
            var data = new String(Files.readAllBytes(path));
            return ResponseEntity.ok(data);
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to load file: " + e.getMessage());
        }
    }

    @PostMapping("/save")
    ResponseEntity<String> saveFile(
            @RequestParam("path") String pathParam, @RequestBody byte[] data) {

        var path = Paths.get("./db", pathParam);

        try {
            var parent = path.getParent();
            if (parent != null) {
                Files.createDirectories(parent);
            }

            Files.write(path, data);

            return ResponseEntity.ok("File saved successfully");
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to save file: " + e.getMessage());
        }
    }

    @GetMapping("/list")
    ResponseEntity<String> listFiles(@RequestParam("path") String pathParam) {
        var path = Paths.get("./db", pathParam);

        if (!Files.exists(path)) {
            return ResponseEntity.notFound().build();
        }

        try {
            var files =
                    Files.list(path)
                            .map(p -> p.getFileName().toString())
                            .map(name -> "\"" + name + "\"")
                            .toArray(String[]::new);

            return ResponseEntity.ok("[" + String.join(",", files) + "]");
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to list files: " + e.getMessage());
        }
    }

    @PostMapping("/rename")
    ResponseEntity<String> renameFile(
            @RequestParam("old") String oldParam, @RequestParam("new") String newParam) {

        var oldPath = Paths.get("./db", oldParam);
        var newPath = Paths.get("./db", newParam);

        if (!Files.exists(oldPath)) {
            return ResponseEntity.notFound().build();
        }

        try {
            var parent = newPath.getParent();
            if (parent != null) {
                Files.createDirectories(parent);
            }

            Files.move(oldPath, newPath);

            return ResponseEntity.ok("File renamed successfully");
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to rename file: " + e.getMessage());
        }
    }
}
