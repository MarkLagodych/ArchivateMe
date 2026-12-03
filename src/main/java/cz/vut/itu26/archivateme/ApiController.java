// Author: Mark Lagodych, xlagodm00

package cz.vut.itu26.archivateme;

import java.nio.file.Files;
import java.nio.file.Paths;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ApiController {
    public ApiController() {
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

    @DeleteMapping("/delete")
    ResponseEntity<String> deleteFile(@RequestParam("path") String pathParam) {
        var path = Paths.get("./db", pathParam);

        if (!Files.exists(path)) {
            return ResponseEntity.notFound().build();
        }

        try {
            Files.delete(path);
            return ResponseEntity.ok("File deleted successfully");
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body("Failed to delete file: " + e.getMessage());
        }
    }

    /// 1. Gets the file path without extension, e.g. `a/b/c`.
    /// 2. Globs the file by extension, i.e. `a/b/c.*`.
    /// 3. Redirects to the first matching file, e.g. `a/b/c.jpg`.
    @GetMapping("/globExtAndRedirect")
    ResponseEntity<Void> globExtAndRedirect(@RequestParam("path") String pathParam) {
        var path = Paths.get("./db", pathParam);

        var parent = path.getParent();
        if (parent == null || !Files.exists(parent)) {
            return ResponseEntity.notFound().build();
        }

        try {
            var globPattern = path.getFileName().toString() + ".*";
            var matchingFiles = Files.newDirectoryStream(parent, globPattern);

            for (var matchingFile : matchingFiles) {
                var result = Paths.get("./db")
                        .relativize(matchingFile)
                        .toString();

                return ResponseEntity.status(302)
                        .header("Location", "../" + result) // go up from /api/
                        .build();
            }

            return ResponseEntity.notFound().build();
        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .build();
        }
    }

}
