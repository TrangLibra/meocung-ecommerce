import { NextResponse } from 'next/server';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const rawImage = typeof body.image === 'string' ? body.image.trim() : '';
    if (!rawImage) {
      return NextResponse.json(
        { ok: false, error: 'Vui lòng tải lên ảnh CCCD mặt trước.' },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const match = rawImage.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const base64Data = match ? match[2] : rawImage;

    const apiKey = (process.env.ADMIN_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { ok: false, error: 'Chưa cấu hình Google AI API Key trên server.' },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const prompt = `Bạn là hệ thống eKYC xác thực Căn cước công dân (CCCD) Việt Nam bằng Google Vision AI.
Hãy kiểm tra hình ảnh đính kèm và trả về JSON chính xác theo cấu trúc:
{
  "is_valid_cccd": true hoặc false (true nếu đây là ảnh chụp thẻ CCCD/CMND Việt Nam rõ nét, có thể đọc được thông tin; false nếu là ảnh khác, ảnh mờ không đọc được, hoặc không phải giấy tờ tùy thân),
  "cccd_number": "Số CCCD (12 chữ số) hoặc CMND đọc được, để chuỗi rỗng nếu không đọc được",
  "full_name": "Họ và tên in trên thẻ (IN HOA), để chuỗi rỗng nếu không đọc được",
  "dob": "Ngày sinh DD/MM/YYYY nếu có, để chuỗi rỗng nếu không thấy",
  "reason": "Lý do ngắn gọn bằng tiếng Việt (vd: 'Xác thực CCCD hợp lệ' hoặc 'Ảnh không phải thẻ CCCD Việt Nam / quá mờ')"
}`;

    const models = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
    let parsed: any = null;
    for (const model of models) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType, data: base64Data } },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: 'application/json',
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
        if (txt) {
          parsed = JSON.parse(txt);
          break;
        }
      }
    }

    if (!parsed) {
      return NextResponse.json(
        { ok: false, error: 'Không thể kết nối Google AI để xác thực CCCD lúc này. Vui lòng thử lại.' },
        { status: 502, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        is_valid_cccd: Boolean(parsed.is_valid_cccd),
        cccd_number: String(parsed.cccd_number || '').trim(),
        full_name: String(parsed.full_name || '').trim(),
        dob: String(parsed.dob || '').trim(),
        reason: String(parsed.reason || (parsed.is_valid_cccd ? 'Xác thực CCCD hợp lệ' : 'Ảnh không phải CCCD hợp lệ')),
      },
      { status: 200, headers: CORS_HEADERS }
    );
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Lỗi xác thực ảnh CCCD.' },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
