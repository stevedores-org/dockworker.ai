//! GPU framework detection for AI/ML projects
//!
//! Scans project files to detect GPU-requiring frameworks and suggests
//! appropriate CUDA configuration.

use std::fs;
use std::path::Path;

/// Result of GPU framework detection
#[derive(Debug, Clone)]
pub struct GpuDetectionResult {
    /// Whether GPU-requiring frameworks were detected
    pub detected: bool,

    /// List of detected GPU frameworks
    pub frameworks: Vec<String>,

    /// Recommended CUDA version
    pub recommended_cuda: String,
}

impl GpuDetectionResult {
    /// Create a detection result with no GPU frameworks found
    pub fn none() -> Self {
        Self {
            detected: false,
            frameworks: Vec::new(),
            recommended_cuda: "12.4".to_string(),
        }
    }

    /// Create a detection result with detected frameworks
    pub fn with_frameworks(frameworks: Vec<String>) -> Self {
        Self {
            detected: !frameworks.is_empty(),
            frameworks,
            recommended_cuda: "12.4".to_string(),
        }
    }
}

/// Detect GPU-requiring frameworks in a project
///
/// Scans common dependency files (pyproject.toml, requirements.txt, Cargo.toml, package.json)
/// for GPU-related packages.
pub fn detect_gpu_frameworks(start_path: impl AsRef<Path>) -> crate::Result<GpuDetectionResult> {
    let start = start_path.as_ref();
    let mut frameworks = Vec::new();

    // Scan Python dependencies
    if let Some(detected) = scan_python_deps(start)? {
        frameworks.extend(detected);
    }

    // Scan Rust dependencies
    if let Some(detected) = scan_rust_deps(start)? {
        frameworks.extend(detected);
    }

    // Scan JavaScript dependencies
    if let Some(detected) = scan_js_deps(start)? {
        frameworks.extend(detected);
    }

    Ok(GpuDetectionResult::with_frameworks(frameworks))
}

/// Scan Python dependency files for GPU frameworks
fn scan_python_deps(start_path: &Path) -> crate::Result<Option<Vec<String>>> {
    let mut frameworks = Vec::new();

    // Check pyproject.toml
    if let Some(mut current) = Some(start_path.to_path_buf()) {
        loop {
            let pyproject = current.join("pyproject.toml");
            if pyproject.exists() {
                if let Ok(content) = fs::read_to_string(&pyproject) {
                    let detected = detect_python_frameworks(&content);
                    frameworks.extend(detected);
                }
                break;
            }

            let req = current.join("requirements.txt");
            if req.exists() {
                if let Ok(content) = fs::read_to_string(&req) {
                    let detected = detect_python_frameworks(&content);
                    frameworks.extend(detected);
                }
                break;
            }

            if !current.pop() {
                break;
            }
        }
    }

    if frameworks.is_empty() {
        Ok(None)
    } else {
        Ok(Some(frameworks))
    }
}

/// Scan Rust dependency files for GPU frameworks
fn scan_rust_deps(start_path: &Path) -> crate::Result<Option<Vec<String>>> {
    let mut frameworks = Vec::new();

    let mut current = start_path.to_path_buf();
    loop {
        let cargo = current.join("Cargo.toml");
        if cargo.exists() {
            if let Ok(content) = fs::read_to_string(&cargo) {
                let detected = detect_rust_frameworks(&content);
                frameworks.extend(detected);
            }
            break;
        }

        if !current.pop() {
            break;
        }
    }

    if frameworks.is_empty() {
        Ok(None)
    } else {
        Ok(Some(frameworks))
    }
}

/// Scan JavaScript dependency files for GPU frameworks
fn scan_js_deps(start_path: &Path) -> crate::Result<Option<Vec<String>>> {
    let mut frameworks = Vec::new();

    let mut current = start_path.to_path_buf();
    loop {
        let pkg = current.join("package.json");
        if pkg.exists() {
            if let Ok(content) = fs::read_to_string(&pkg) {
                let detected = detect_js_frameworks(&content);
                frameworks.extend(detected);
            }
            break;
        }

        if !current.pop() {
            break;
        }
    }

    if frameworks.is_empty() {
        Ok(None)
    } else {
        Ok(Some(frameworks))
    }
}

/// Detect Python GPU frameworks from file content
fn detect_python_frameworks(content: &str) -> Vec<String> {
    let mut detected = Vec::new();

    let patterns = [
        ("torch", "PyTorch"),
        ("tensorflow", "TensorFlow"),
        ("transformers", "Hugging Face Transformers"),
        ("vllm", "vLLM"),
        ("llama-cpp-python", "llama-cpp-python"),
        ("onnxruntime-gpu", "ONNX Runtime GPU"),
        ("jax[cuda]", "JAX CUDA"),
        ("cupy-", "CuPy"),
        ("nvidia-", "NVIDIA Packages"),
    ];

    for (pattern, name) in patterns {
        if content.contains(pattern) {
            detected.push(name.to_string());
        }
    }

    detected
}

/// Detect Rust GPU frameworks from file content
fn detect_rust_frameworks(content: &str) -> Vec<String> {
    let mut detected = Vec::new();

    let patterns = [
        ("tch", "PyTorch Rust Bindings"),
        ("candle-", "Candle"),
        ("cudarc", "CUDA Runtime for Rust"),
        ("cust", "CUDA Toolkit"),
        ("nvml-wrapper", "NVIDIA Management Library"),
    ];

    for (pattern, name) in patterns {
        if content.contains(pattern) {
            detected.push(name.to_string());
        }
    }

    detected
}

/// Detect JavaScript GPU frameworks from file content
fn detect_js_frameworks(content: &str) -> Vec<String> {
    let mut detected = Vec::new();

    let patterns = [
        ("@tensorflow/tfjs-node-gpu", "TensorFlow.js GPU"),
        ("onnxruntime-node", "ONNX Runtime Node"),
        ("node-llama-cpp", "node-llama-cpp"),
    ];

    for (pattern, name) in patterns {
        if content.contains(pattern) {
            detected.push(name.to_string());
        }
    }

    detected
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_detect_python_torch() {
        let content = r#"
            [project]
            dependencies = [
                "torch>=2.0",
                "torchvision",
            ]
        "#;
        let detected = detect_python_frameworks(content);
        assert!(detected.contains(&"PyTorch".to_string()));
    }

    #[test]
    fn test_detect_python_tensorflow() {
        let content = "tensorflow>=2.13.0";
        let detected = detect_python_frameworks(content);
        assert!(detected.contains(&"TensorFlow".to_string()));
    }

    #[test]
    fn test_detect_rust_cudarc() {
        let content = r#"
            [dependencies]
            cudarc = "0.9"
        "#;
        let detected = detect_rust_frameworks(content);
        assert!(detected.contains(&"CUDA Runtime for Rust".to_string()));
    }

    #[test]
    fn test_detect_js_tensorflow() {
        let content = r#"
            "dependencies": {
                "@tensorflow/tfjs-node-gpu": "^4.0.0"
            }
        "#;
        let detected = detect_js_frameworks(content);
        assert!(detected.contains(&"TensorFlow.js GPU".to_string()));
    }

    #[test]
    fn test_no_gpu_frameworks() {
        let content = "numpy==1.24.0\npandas==1.5.0";
        let detected = detect_python_frameworks(content);
        assert!(detected.is_empty());
    }

    #[test]
    fn test_detection_result() {
        let result = GpuDetectionResult::with_frameworks(vec![
            "PyTorch".to_string(),
            "TensorFlow".to_string(),
        ]);
        assert!(result.detected);
        assert_eq!(result.frameworks.len(), 2);
    }
}
