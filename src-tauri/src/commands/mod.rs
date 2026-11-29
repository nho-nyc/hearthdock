//! The IPC surface. Every argument is untrusted and validated before use.
//! Commands are marked `async` so none of them can block the UI thread.
pub mod apps;
pub mod config;
pub mod files;
pub mod shell;
pub mod system;
