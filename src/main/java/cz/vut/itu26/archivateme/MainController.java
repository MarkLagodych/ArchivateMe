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

    @GetMapping("/load/{fileName}")
    ResponseEntity<String> loadFile(
            @PathVariable String fileName, @RequestParam(required = false) String dir) {

        if (dir == null) dir = "";

        var dirPath = Paths.get("./db", dir);
        var path = Paths.get(dirPath.toString(), fileName);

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

    @PostMapping("/save/{fileName}")
    ResponseEntity<String> saveFile(
            @PathVariable String fileName,
            @RequestBody String data,
            @RequestParam(required = false) String dir) {

        if (dir == null) dir = "";

        var dirPath = Paths.get("./db", dir);
        var path = Paths.get(dirPath.toString(), fileName);

        try {
            Files.createDirectories(dirPath);
            Files.write(path, data.getBytes());
            return ResponseEntity.ok("File saved successfully");
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to save file: " + e.getMessage());
        }
    }
}
