//! Shell icons rendered to PNG `data:` URLs.
use super::com::{error, wide, Com};
use base64::Engine;
use hearth_core::paths::display_path;
use std::path::Path;
use windows::Win32::Foundation::SIZE;
use windows::Win32::Graphics::Gdi::{
    DeleteObject, GetDC, GetDIBits, GetObjectW, ReleaseDC, BITMAP, BITMAPINFO, BITMAPINFOHEADER,
    BI_RGB, DIB_RGB_COLORS, HBITMAP, HGDIOBJ,
};
use windows::Win32::UI::Shell::{
    IShellItemImageFactory, SHCreateItemFromParsingName, SIIGBF_BIGGERSIZEOK, SIIGBF_ICONONLY,
};

pub fn app_icon(id: &str, size: i32) -> Result<String, String> {
    icon_for(&format!(r"shell:AppsFolder\{id}"), size)
}

pub fn path_icon(path: &Path, size: i32) -> Result<String, String> {
    icon_for(&display_path(path), size)
}

fn icon_for(parsing_name: &str, size: i32) -> Result<String, String> {
    let _com = Com::init();
    let size = size.clamp(16, 256);
    // SAFETY: the bitmap returned by GetImage is owned here and deleted after copying.
    unsafe {
        let factory: IShellItemImageFactory =
            SHCreateItemFromParsingName(&wide(parsing_name), None)
                .map_err(|e| error("find item", e))?;
        let bitmap = factory
            .GetImage(
                SIZE { cx: size, cy: size },
                SIIGBF_ICONONLY | SIIGBF_BIGGERSIZEOK,
            )
            .map_err(|e| error("render icon", e))?;
        let pixels = read_bitmap(bitmap);
        let _ = DeleteObject(HGDIOBJ(bitmap.0));
        let (rgba, width, height) = pixels?;
        encode(&rgba, width, height)
    }
}

unsafe fn read_bitmap(bitmap: HBITMAP) -> Result<(Vec<u8>, u32, u32), String> {
    let mut info = BITMAP::default();
    let read = GetObjectW(
        HGDIOBJ(bitmap.0),
        std::mem::size_of::<BITMAP>() as i32,
        Some(&mut info as *mut _ as *mut _),
    );
    let (width, height) = (info.bmWidth, info.bmHeight.abs());
    if read == 0 || width <= 0 || height <= 0 || width > 512 || height > 512 {
        return Err("unexpected icon bitmap".into());
    }
    let mut header = BITMAPINFO {
        bmiHeader: BITMAPINFOHEADER {
            biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
            biWidth: width,
            biHeight: -height, // top-down rows
            biPlanes: 1,
            biBitCount: 32,
            biCompression: BI_RGB.0,
            ..Default::default()
        },
        ..Default::default()
    };
    let mut buffer = vec![0u8; (width * height * 4) as usize];
    let screen = GetDC(None);
    let lines = GetDIBits(
        screen,
        bitmap,
        0,
        height as u32,
        Some(buffer.as_mut_ptr() as *mut _),
        &mut header,
        DIB_RGB_COLORS,
    );
    ReleaseDC(None, screen);
    if lines == 0 {
        return Err("could not read icon pixels".into());
    }
    to_straight_rgba(&mut buffer);
    Ok((buffer, width as u32, height as u32))
}

/// The shell hands back premultiplied BGRA; PNG wants straight RGBA.
fn to_straight_rgba(buffer: &mut [u8]) {
    let (pixels, _) = buffer.as_chunks_mut::<4>();
    let has_alpha = pixels.iter().any(|p| p[3] != 0);
    for pixel in pixels {
        pixel.swap(0, 2);
        if !has_alpha {
            pixel[3] = 255;
        } else if pixel[3] != 0 && pixel[3] != 255 {
            let alpha = u16::from(pixel[3]);
            for channel in &mut pixel[..3] {
                *channel = (u16::from(*channel) * 255 / alpha).min(255) as u8;
            }
        }
    }
}

fn encode(rgba: &[u8], width: u32, height: u32) -> Result<String, String> {
    let mut out = Vec::new();
    let mut encoder = png::Encoder::new(&mut out, width, height);
    encoder.set_color(png::ColorType::Rgba);
    encoder.set_depth(png::BitDepth::Eight);
    let mut writer = encoder.write_header().map_err(|e| e.to_string())?;
    writer.write_image_data(rgba).map_err(|e| e.to_string())?;
    writer.finish().map_err(|e| e.to_string())?;
    Ok(format!(
        "data:image/png;base64,{}",
        base64::engine::general_purpose::STANDARD.encode(out)
    ))
}
