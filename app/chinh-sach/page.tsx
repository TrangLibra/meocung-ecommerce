import React from 'react';
import Link from 'next/link';
import { Truck, RotateCcw, ShoppingBag, ShieldCheck, Phone, ArrowLeft } from 'lucide-react';
import ReturnRequestForm from '@/components/ReturnRequestForm';

export const metadata = {
  title: 'Chính Sách & Hỗ Trợ | Mèo Cưng Pet Shop',
  description:
    'Chính sách giao hàng 2H, đổi trả trong 7 ngày, hướng dẫn mua hàng & thanh toán và cam kết sản phẩm chính hãng tại Mèo Cưng Pet Shop.',
};

const POLICIES = [
  {
    id: 'giao-hang',
    icon: Truck,
    badge: 'Giao hàng hỏa tốc',
    title: '1. Chính sách giao hàng 2H',
    summary: 'Giao nhanh trong 2 giờ nội thành TP.HCM & Hà Nội, hỗ trợ giao toàn quốc 1–4 ngày.',
    bullets: [
      'Nội thành TP.HCM & Hà Nội: Phí tiêu chuẩn 20.000đ — Miễn phí vận chuyển cho đơn từ 300.000đ. Thời gian giao hỏa tốc 2H trong khung 8:00 – 20:00.',
      'Khu vực Miền Nam & Miền Trung (Bình Dương, Đồng Nai, Cần Thơ, Đà Nẵng, Khánh Hòa): Phí 30.000đ — Miễn phí cho đơn từ 450.000đ (1–3 ngày làm việc).',
      'Khu vực Miền Bắc & Toàn quốc: Phí 35.000đ — Miễn phí cho đơn từ 500.000đ (2–4 ngày làm việc).',
      'Đơn hàng nhiều gian hàng (Multi-Seller) sẽ tự động tách kiện và hiển thị rõ trạng thái từng đơn trong mục Trạng thái đơn hàng.',
    ],
  },
  {
    id: 'doi-tra',
    icon: RotateCcw,
    badge: 'An tâm mua sắm',
    title: '2. Chính sách đổi trả trong 7 ngày',
    summary: 'Hỗ trợ đổi mới hoặc hoàn tiền 100% trong vòng 7 ngày kể từ khi nhận hàng.',
    bullets: [
      'Áp dụng đổi trả miễn phí nếu sản phẩm bị lỗi từ nhà sản xuất, rách/bục bao bì khi vận chuyển, giao nhầm phân loại/size hoặc cận hạn sử dụng.',
      'Sản phẩm đổi trả cần giữ nguyên tem mác, chưa qua sử dụng (đối với quần áo/phụ kiện, hỗ trợ đổi size trong 7 ngày nếu còn mới 100%).',
      'Khách hàng quay video mở hộp để được xử lý đổi trả nhanh trong 24 giờ qua Hotline 0382 542 737 hoặc mục Đơn hàng.',
      'Hoàn tiền qua chuyển khoản ngân hàng trong 1–3 ngày làm việc sau khi gian hàng xác nhận đã nhận lại hàng.',
    ],
  },
  {
    id: 'mua-hang',
    icon: ShoppingBag,
    badge: 'Đặt hàng dễ dàng',
    title: '3. Hướng dẫn mua hàng & thanh toán',
    summary: 'Quy trình đặt hàng 4 bước đơn giản, áp dụng tự động ưu đãi mua nhiều & mã giảm giá.',
    bullets: [
      'Bước 1: Chọn sản phẩm, chọn đúng phân loại/quy cách (khối lượng, số lon, size quần áo...) và số lượng mong muốn.',
      'Bước 2: Hệ thống tự động áp dụng mức giá ưu đãi mua nhiều (nếu đạt số lượng tối thiểu) và thêm vào Giỏ hàng.',
      'Bước 3: Kiểm tra giỏ hàng, nhập mã voucher khuyến mãi (nếu có), điền địa chỉ nhận hàng và xác nhận đặt hàng.',
      'Bước 4: Hỗ trợ thanh toán linh hoạt: Thanh toán khi nhận hàng (COD) hoặc Chuyển khoản ngân hàng / Quét mã VietQR.',
    ],
  },
  {
    id: 'chinh-hang',
    icon: ShieldCheck,
    badge: '100% Chính hãng',
    title: '4. Cam kết sản phẩm chính hãng',
    summary: 'Toàn bộ thức ăn hạt, pate, cát vệ sinh và phụ kiện đều được kiểm duyệt chặt chẽ.',
    bullets: [
      '100% sản phẩm bán trên sàn Mèo Cưng đều có nguồn gốc xuất xứ rõ ràng, tem nhãn phụ tiếng Việt và hạn sử dụng mới.',
      'Mọi gian hàng đối tác (Seller) đều trải qua bước xác thực danh tính và kiểm duyệt sản phẩm bởi Admin trước khi hiển thị công khai.',
      'Hoàn tiền 200% nếu phát hiện hàng giả, hàng nhái hoặc sản phẩm kém chất lượng.',
      'Đội ngũ Trợ lý AI & tư vấn viên dinh dưỡng luôn sẵn sàng hỗ trợ chọn thức ăn phù hợp độ tuổi và thể trạng của mèo cưng.',
    ],
  },
];

export default function PolicyPage() {
  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 space-y-8">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-orange-50 via-white to-orange-50 rounded-3xl border border-orange-100 p-6 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ff7f5c] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại Trang chủ</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900">
            Chính Sách &amp; Hỗ Trợ Khách Hàng
          </h1>
          <p className="text-sm text-gray-600 max-w-2xl">
            Mèo Cưng Pet Shop cam kết mang đến trải nghiệm mua sắm minh bạch, giao hàng hỏa tốc và bảo vệ quyền lợi tốt nhất cho các &ldquo;sen&rdquo;.
          </p>
        </div>
        <a
          href="tel:0382542737"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#ff7f5c] hover:bg-[#f0643d] text-white font-bold text-xs shadow-md transition shrink-0 self-start sm:self-center"
        >
          <Phone className="w-4 h-4" />
          <span>Hotline hỗ trợ: 0382 542 737</span>
        </a>
      </div>

      {/* Quick Anchor Nav */}
      <div className="flex flex-wrap gap-2">
        {POLICIES.map((p) => (
          <a
            key={p.id}
            href={`#${p.id}`}
            className="px-4 py-2 rounded-full bg-white border border-gray-200 hover:border-[#ff7f5c] hover:text-[#ff7f5c] text-xs font-bold text-gray-700 transition shadow-xs"
          >
            {p.title}
          </a>
        ))}
      </div>

      {/* Policy Cards */}
      <div className="space-y-6">
        {POLICIES.map((p) => {
          const Icon = p.icon;
          return (
            <section
              key={p.id}
              id={p.id}
              className="scroll-mt-24 bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#ff7f5c] flex items-center justify-center shrink-0">
                  <Icon className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-orange-50 text-[#ff7f5c] text-[11px] font-bold">
                    {p.badge}
                  </span>
                  <h2 className="text-lg sm:text-xl font-black text-gray-900">{p.title}</h2>
                  <p className="text-xs sm:text-sm text-gray-500">{p.summary}</p>
                </div>
              </div>
              <ul className="space-y-2.5 pl-4 sm:pl-16 text-xs sm:text-sm text-gray-700 list-disc">
                {p.bullets.map((b, idx) => (
                  <li key={idx} className="leading-relaxed">
                    {b}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <ReturnRequestForm />
    </div>
  );
}
