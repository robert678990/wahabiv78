
import React from 'react';
import { Sale, SaleItem } from '../types';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

interface ReceiptProps {
  sale: Partial<Sale> & { items: SaleItem[] };
  businessName?: string;
  businessAddress?: string;
  businessPhone?: string;
  thankYouMessage?: string;
  footerNote?: string;
  logoUrl?: string;
}

export default function Receipt({ 
  sale, 
  businessName = "متجر العطور والتوابل", 
  businessAddress = "شارع محمد الخامس، الدار البيضاء",
  businessPhone = "0612345678",
  thankYouMessage = "شكراً لكم على زيارتكم!",
  footerNote = "يرجى زيارتنا مرة أخرى",
  logoUrl,
  width = '80mm'
}: ReceiptProps & { width?: '80mm' | '58mm' | 'A4' }) {
  const subtotal = sale.items.reduce((sum, item) => {
    const discountVal = item.discountType === 'amount' 
      ? (item.discount || 0) 
      : (item.price * (item.discount || 0) / 100);
    return sum + ((item.price - discountVal) * item.quantity);
  }, 0);

  const total = sale.total || subtotal;

  if (width === 'A4') {
    return (
      <div 
        className="receipt-container p-12 bg-white text-black font-sans text-sm mx-auto min-h-[297mm] w-[210mm] border shadow-sm print:shadow-none print:border-none print:p-8" 
        dir="rtl"
      >
        {/* A4 Header */}
        <div className="flex justify-between items-start mb-12 border-b-2 border-slate-900 pb-8">
          <div>
            <h1 className="text-4xl font-black text-slate-900 mb-2">{businessName}</h1>
            <p className="text-lg text-slate-600">{businessAddress}</p>
            <p className="text-lg font-bold">الهاتف: {businessPhone}</p>
          </div>
          {logoUrl && (
            <img src={logoUrl} alt="Logo" className="w-32 h-32 object-contain grayscale" referrerPolicy="no-referrer" />
          )}
        </div>

        <div className="grid grid-cols-2 gap-12 mb-12">
          <div className="space-y-2">
            <h3 className="text-lg font-black border-b border-slate-200 pb-1 mb-3">بيانات الفاتورة</h3>
            <div className="flex justify-between">
              <span className="text-slate-500">رقم الفاتورة:</span>
              <span className="font-bold">#{sale.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">التاريخ:</span>
              <span className="font-bold">
                {sale.timestamp ? format(sale.timestamp.toDate ? sale.timestamp.toDate() : new Date(), 'yyyy-MM-dd HH:mm') : format(new Date(), 'yyyy-MM-dd HH:mm')}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">نوع الدفع:</span>
              <span className="font-bold">{sale.paymentType === 'cash' ? 'نقدا' : (sale.paymentType === 'credit' ? 'كريدي' : 'بطاقة')}</span>
            </div>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-black border-b border-slate-200 pb-1 mb-3">بيانات الزبون</h3>
            <div className="flex justify-between">
              <span className="text-slate-500">الاسم:</span>
              <span className="font-bold">{sale.customerName || 'زبون نقدي'}</span>
            </div>
            {sale.customerPhone && (
              <div className="flex justify-between">
                <span className="text-slate-500">الهاتف:</span>
                <span className="font-bold">{sale.customerPhone}</span>
              </div>
            )}
          </div>
        </div>

        {/* A4 Items Table */}
        <div className="mb-12">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-100 border-b-2 border-slate-900">
                <th className="py-3 px-2 border w-12 text-center">#</th>
                <th className="py-3 px-4 border">المنتج</th>
                <th className="py-3 px-4 border text-center">الوحدة</th>
                <th className="py-3 px-4 border text-center uppercase">الكمية</th>
                <th className="py-3 px-4 border text-center uppercase">سعر الوحدة</th>
                <th className="py-3 px-4 border text-left uppercase">المجموع</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item, index) => (
                <tr key={index} className="border-b border-slate-200">
                  <td className="py-4 px-2 border text-center font-bold text-slate-500 italic">{index + 1}</td>
                  <td className="py-4 px-4 border">
                    <div className="font-black text-lg">{item.name}</div>
                  </td>
                  <td className="py-4 px-4 border text-center font-bold">{item.unit || '-'}</td>
                  <td className="py-4 px-4 border text-center font-black text-lg">{item.quantity}</td>
                  <td className="py-4 px-4 border text-center font-bold text-lg">{item.price.toFixed(2)}</td>
                  <td className="py-4 px-4 border text-left font-black text-xl">
                    {((item.price || 0) * (item.quantity || 0)).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* A4 Totals */}
        <div className="flex justify-end mb-12">
          <div className="w-80 space-y-3 bg-slate-50 p-6 rounded-2xl border border-slate-200">
            <div className="flex justify-between text-lg">
              <span className="text-slate-500">المجموع الفرعي:</span>
              <span className="font-bold">{(subtotal || 0).toFixed(2)} DH</span>
            </div>
            {sale.discountValue && sale.discountValue > 0 && (
              <div className="flex justify-between text-lg text-rose-600">
                <span>الخصم:</span>
                <span className="font-bold">-{(sale.discountValue || 0).toFixed(2)} DH</span>
              </div>
            )}
            <div className="flex justify-between text-2xl font-black border-t border-slate-300 pt-3">
              <span>الإجمالي:</span>
              <span className="text-indigo-600">{(total || 0).toFixed(2)} DH</span>
            </div>
            {sale.paymentType === 'cash' && (
              <div className="mt-4 pt-4 border-t border-dashed border-slate-300 space-y-2">
                <div className="flex justify-between text-lg">
                  <span className="text-slate-500">المدفوع:</span>
                  <span className="font-bold">{(sale as any).paid?.toFixed(2) || '0.00'} DH</span>
                </div>
                <div className="flex justify-between text-xl font-black text-emerald-600">
                  <span>الباقي:</span>
                  <span>{(sale as any).change?.toFixed(2) || '0.00'} DH</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* A4 Footer */}
        <div className="mt-auto pt-12 border-t-2 border-slate-900 text-center">
          <p className="text-2xl font-black mb-2 uppercase">{thankYouMessage}</p>
          <p className="text-lg text-slate-500 mb-8">{footerNote}</p>
          <div className="text-[10px] text-slate-400 italic">
            طبع في: {format(new Date(), 'yyyy-MM-dd HH:mm:ss')} | نظام تسيير المبيعات v1.0
          </div>
        </div>

        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            @page {
              margin: 0;
              size: A4;
            }
            body * {
              visibility: hidden;
            }
            .receipt-container, .receipt-container * {
              visibility: visible;
            }
            .receipt-container {
              position: absolute;
              left: 0;
              top: 0;
              width: 210mm;
              height: 297mm;
              padding: 15mm;
              margin: 0;
              box-shadow: none;
              border: none;
            }
          }
        `}} />
      </div>
    );
  }

  return (
    <div 
      className={cn(
        "receipt-container p-2 bg-white text-black font-mono text-[12px] mx-auto leading-tight print:p-0",
        width === '80mm' ? "w-[80mm]" : "w-[58mm]"
      )} 
      dir="rtl"
    >
      {/* Header */}
      <div className="text-center mb-4 border-b-2 border-black pb-2">
        {logoUrl && (
          <div className="flex justify-center mb-2">
            <img src={logoUrl} alt="Logo" className="w-16 h-16 object-contain grayscale" referrerPolicy="no-referrer" />
          </div>
        )}
        <h2 className="text-xl font-black uppercase mb-1">{businessName}</h2>
        <div className="space-y-0.5 text-[10px] font-bold">
          <p>{businessAddress}</p>
          <p className="text-[11px] font-black">الهاتف: {businessPhone}</p>
        </div>
      </div>

      {/* Sale Info */}
      <div className="space-y-1 mb-4 text-[11px] border-b border-dashed border-black pb-2">
        <div className="flex justify-between">
          <span>رقم الفاتورة:</span>
          <span className="font-black">#{sale.invoiceNumber}</span>
        </div>
        <div className="flex justify-between">
          <span>التاريخ:</span>
          <span className="font-black">
            {sale.timestamp ? format(sale.timestamp.toDate ? sale.timestamp.toDate() : new Date(), 'yyyy-MM-dd HH:mm') : format(new Date(), 'yyyy-MM-dd HH:mm')}
          </span>
        </div>
        <div className="flex justify-between">
          <span>الزبون:</span>
          <span className="font-black">{sale.customerName || 'زبون نقدي'}</span>
        </div>
        {sale.customerPhone && (
          <div className="flex justify-between">
            <span>الهاتف:</span>
            <span className="font-black">{sale.customerPhone}</span>
          </div>
        )}
      </div>

      {/* Items Table */}
      <div className="mb-4">
        <div className="grid grid-cols-12 border-b border-black pb-1 mb-1 font-black text-[10px] uppercase">
          <div className="col-span-5 text-right">المنتج</div>
          <div className="col-span-2 text-center">وح</div>
          <div className="col-span-1 text-center">كم</div>
          <div className="col-span-4 text-left">المجموع</div>
        </div>
        <div className="space-y-1.5">
          {sale.items.map((item, index) => (
            <div key={index} className="grid grid-cols-12 text-[11px] items-start border-b border-slate-50 pb-1 last:border-0">
              <div className="col-span-5">
                <div className="font-black leading-tight">{item.name}</div>
                <div className="text-[11px] font-bold opacity-100">{item.price.toFixed(2)} DH</div>
              </div>
              <div className="col-span-2 text-center font-bold opacity-70">{item.unit || '-'}</div>
              <div className="col-span-1 text-center font-black">{item.quantity}</div>
              <div className="col-span-4 text-left font-black">
                {((item.price || 0) * (item.quantity || 0)).toFixed(2)}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Totals */}
      <div className="border-t border-black pt-2 space-y-1">
        <div className="flex justify-between text-[11px] font-bold">
          <span>المجموع:</span>
          <span>{(subtotal || 0).toFixed(2)} DH</span>
        </div>
        {sale.discountValue && sale.discountValue > 0 && (
          <div className="flex justify-between text-[11px] font-bold">
            <span>الخصم:</span>
            <span>-{(sale.discountValue || 0).toFixed(2)} DH</span>
          </div>
        )}
        <div className="flex justify-between font-black text-lg border-t border-black mt-1 pt-1">
          <span>الإجمالي:</span>
          <span>{(total || 0).toFixed(2)} DH</span>
        </div>
        
        {/* Payment Info */}
        <div className="mt-4 space-y-1 border-t border-dashed border-black pt-2">
          <div className="flex justify-between text-[11px]">
            <span>طريقة الدفع:</span>
            <span className="font-black">{sale.paymentType === 'cash' ? 'نقدا' : (sale.paymentType === 'credit' ? 'كريدي' : 'بطاقة')}</span>
          </div>
          {sale.paymentType === 'cash' && (
            <>
              <div className="flex justify-between text-[11px]">
                <span>المدفوع:</span>
                <span className="font-black">{(sale as any).paid?.toFixed(2) || '0.00'} DH</span>
              </div>
              <div className="flex justify-between text-[11px] font-black bg-slate-50 p-0.5">
                <span>الباقي:</span>
                <span>{(sale as any).change?.toFixed(2) || '0.00'} DH</span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="text-center mt-6 pt-4 border-t-2 border-black">
        <p className="text-[14px] font-black uppercase mb-1">{thankYouMessage}</p>
        <p className="text-[11px] font-black italic">{footerNote}</p>
        
        <div className="mt-4 flex justify-center">
          <div className="border border-black px-2 py-0.5 text-[10px] font-black">
            {sale.invoiceNumber}
          </div>
        </div>
        
        <div className="mt-4 space-y-0.5">
          <p className="text-[9px] opacity-60">تاريخ الطباعة: {format(new Date(), 'yyyy-MM-dd HH:mm:ss')}</p>
          <p className="text-[9px] opacity-40 italic">نظام تسيير المبيعات v1.0</p>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          @page {
            margin: 0;
            size: ${width} auto;
          }
          body * {
            visibility: hidden;
          }
          .receipt-container, .receipt-container * {
            visibility: visible;
          }
          .receipt-container {
            position: absolute;
            left: 0;
            top: 0;
            width: ${width};
            padding: 2mm;
            margin: 0;
            box-shadow: none;
          }
          ::-webkit-scrollbar {
            display: none;
          }
        }
      `}} />
    </div>
  );
}
