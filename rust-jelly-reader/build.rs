fn main() {
    slint_build::compile("ui/app.slint").expect("Failed to compile Slint UI");

    #[cfg(target_os = "windows")]
    {
        let mut res = winresource::WindowsResource::new();
        res.set_icon("assets/jelly_reader.ico");
        res.set("ProductName", "Jelly Reader");
        res.set(
            "FileDescription",
            "Jelly Reader — Multi-Engine PDF Reader (Rust & Slint)",
        );
        res.set("CompanyName", "Jelly Reader");
        res.set("LegalCopyright", "Copyright (c) Jelly Reader");
        res.compile().expect("Failed to embed Windows icon resource");
    }
}
