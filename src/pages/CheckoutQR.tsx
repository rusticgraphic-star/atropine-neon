import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Upload, QrCode, Smartphone, Download, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { QRCodeCanvas } from 'qrcode.react';
import upiQrFallback from '@/assets/upi-qr.png';

const CheckoutQR = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const orderData = location.state?.orderData;

  const [upiId, setUpiId] = useState('atropine@ybl');
  const [qrUrl, setQrUrl] = useState(upiQrFallback);
  const [qrView, setQrView] = useState<'dynamic' | 'custom'>('dynamic');
  const [screenshot, setScreenshot] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (!orderData) {
      navigate('/shop');
      return;
    }

    fetchConfig();
  }, [orderData, navigate]);

  const fetchConfig = async () => {
    const localUpi = localStorage.getItem('admin_upi_id');
    if (localUpi && localUpi !== '8668657835@ybl') setUpiId(localUpi);
    const localQr = localStorage.getItem('admin_qr_url');
    if (localQr) setQrUrl(localQr);

    try {
      const { data: upiData } = await supabase
        .from('site_config')
        .select('value')
        .eq('key', 'upi_id')
        .maybeSingle();

      if (upiData?.value && upiData.value !== '8668657835@ybl') {
        setUpiId(upiData.value);
        localStorage.setItem('admin_upi_id', upiData.value);
      } else {
        const active = (localUpi && localUpi !== '8668657835@ybl') ? localUpi : 'atropine@ybl';
        setUpiId(active);
        localStorage.setItem('admin_upi_id', active);
      }

      const { data: qrData } = await supabase
        .from('site_config')
        .select('value')
        .eq('key', 'qr_url')
        .maybeSingle();

      if (qrData?.value) {
        if (!localQr || localQr === qrData.value) {
          setQrUrl(qrData.value);
        }
      }
    } catch (e) {
      console.warn('Config fetch error:', e);
    }
  };

  const cleanAmount = orderData?.price ? String(orderData.price).replace(/[^0-9.]/g, '') : '';
  const cleanAmountVal = cleanAmount || '0';

  const handleScreenshotChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setScreenshot(file);
    }
  };

  const downloadQR = () => {
    const canvas = document.getElementById('upi-qr-canvas') as HTMLCanvasElement;
    if (canvas) {
      const pngUrl = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.href = pngUrl;
      downloadLink.download = `Atropine-QR-${orderData?.orderId || 'Payment'}.png`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
      toast({
        title: 'Downloaded!',
        description: 'QR Code saved to device. You can open it in PhonePe/GPay from Gallery.',
      });
    }
  };

  const handleSubmit = async () => {
    setUploading(true);

    let screenshotUrl = null;

    if (screenshot) {
      try {
        const fileExt = screenshot.name.split('.').pop();
        const fileName = `screenshots/${orderData.orderId}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('payment-assets')
          .upload(fileName, screenshot);

        if (!uploadError) {
          const { data: urlData } = supabase.storage
            .from('payment-assets')
            .getPublicUrl(fileName);
          screenshotUrl = urlData.publicUrl;
        }
      } catch (err) {
        console.warn('Screenshot upload skipped:', err);
      }
    }

    try {
      await supabase
        .from('orders')
        .update({ payment_screenshot_url: screenshotUrl })
        .eq('order_id', orderData.orderId);
    } catch (err) {
      console.warn('Order update skipped:', err);
    }

    toast({
      title: 'Success',
      description: 'Order submitted successfully',
    });

    setUploading(false);
    navigate(`/order-success?orderId=${orderData.orderId}`);
  };

  if (!orderData) {
    return null;
  }

  const cleanUpi = (upiId && upiId !== '8668657835@ybl' ? upiId : 'atropine@ybl').trim();
  const cleanOrderId = (orderData?.orderId || `ATR${Date.now()}`).replace(/[^a-zA-Z0-9]/g, '');

  // NPCI Dynamic UPI payment URI with pre-filled amount and order ref
  const upiPaymentUri = `upi://pay?pa=${cleanUpi}&pn=Atropine&am=${cleanAmountVal}&cu=INR&tr=${cleanOrderId}&tn=Order${cleanOrderId}`;

  const hasCustomUploadedQr = Boolean(qrUrl && qrUrl !== upiQrFallback && !qrUrl.includes('upi-qr.png'));

  return (
    <div className="min-h-screen bg-background pt-32 pb-24">
      <div className="container mx-auto px-4 max-w-xl">
        <h1 className="text-3xl md:text-4xl font-extrabold text-foreground mb-3 text-center">
          Scan & Pay to Complete Order
        </h1>
        <p className="text-center text-sm text-muted-foreground mb-8">
          Scan with any UPI app on desktop, or tap the button below on mobile
        </p>

        <div className="bg-panel rounded-2xl p-6 md:p-8 border border-primary/30 space-y-6 shadow-2xl">
          {/* Custom QR vs Dynamic QR Switcher if custom uploaded */}
          {hasCustomUploadedQr && (
            <div className="flex justify-center">
              <div className="bg-background border border-border p-1 rounded-xl flex gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setQrView('dynamic')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                    qrView === 'dynamic'
                      ? 'bg-primary text-primary-foreground shadow'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  ⚡ Dynamic Scannable QR
                </button>
                <button
                  type="button"
                  onClick={() => setQrView('custom')}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                    qrView === 'custom'
                      ? 'bg-primary text-primary-foreground shadow'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Custom Merchant QR
                </button>
              </div>
            </div>
          )}

          {/* QR Code Container */}
          <div className="bg-slate-900 rounded-2xl p-6 flex flex-col items-center justify-center border-2 border-emerald-500/40 shadow-inner">
            {hasCustomUploadedQr && qrView === 'custom' ? (
              <div className="p-4 bg-white rounded-2xl shadow-md border border-slate-300">
                <img
                  src={qrUrl}
                  alt="UPI QR Code"
                  className="w-64 h-64 object-contain rounded-lg"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center">
                {/* Clean White Card with Large Simple QR modules */}
                <div className="p-4 bg-white rounded-2xl shadow-2xl border-4 border-slate-100 flex items-center justify-center">
                  <QRCodeCanvas
                    id="upi-qr-canvas"
                    value={upiPaymentUri}
                    size={260}
                    level="L"
                    includeMargin={true}
                  />
                </div>

                <div className="flex items-center gap-2 mt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={downloadQR}
                    className="text-xs border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200"
                  >
                    <Download className="w-3.5 h-3.5 mr-1 text-emerald-400" />
                    Save QR to Phone Gallery
                  </Button>
                </div>
              </div>
            )}

            <p className="text-xs text-slate-200 font-medium mt-3 flex items-center gap-1.5 text-center">
              <QrCode className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Scan with Google Pay, PhonePe, Paytm, or any UPI app</span>
            </p>
          </div>

          {/* Single Universal Mobile Pay Button */}
          <div>
            <a
              href={upiPaymentUri}
              className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-bold py-4 px-6 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 text-center text-base"
            >
              <Smartphone className="w-5 h-5 shrink-0" />
              <span>Pay Now with UPI App (GPay / PhonePe / Paytm)</span>
            </a>
            <p className="text-[11px] text-muted-foreground text-center mt-1.5">
              Tapping will open your phone's UPI app selection directly
            </p>
          </div>

          {/* Amount Box */}
          <div className="p-4 bg-background rounded-xl border border-border text-center">
            <p className="text-xs text-muted-foreground mb-1">Amount to Pay</p>
            <p className="text-3xl font-extrabold text-primary">{orderData.price}</p>
            {orderData.tierLabel && (
              <p className="text-xs text-muted-foreground mt-1">{orderData.tierLabel}</p>
            )}
          </div>

          {/* Screenshot Upload */}
          <div>
            <Label htmlFor="screenshot" className="text-foreground">
              Upload Payment Screenshot (Optional)
            </Label>
            <div className="mt-2">
              <Input
                id="screenshot"
                type="file"
                accept="image/*"
                onChange={handleScreenshotChange}
                className="bg-background border-border text-foreground"
              />
              {screenshot && (
                <p className="text-sm text-green-500 mt-2">
                  Screenshot selected: {screenshot.name}
                </p>
              )}
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-3 bg-background/50 p-4 rounded-xl border border-border/50">
            <h3 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary" />
              Easy Payment Steps:
            </h3>
            <ol className="space-y-1.5 text-xs text-muted-foreground list-decimal list-inside">
              <li>Scan the QR code using any UPI app (Google Pay, PhonePe, Paytm, BHIM)</li>
              <li>Or tap <strong>"Pay Now with UPI App"</strong> above if you are on mobile</li>
              <li>Approve the payment of <strong className="text-primary">{orderData.price}</strong> using your UPI PIN</li>
              <li>Upload payment screenshot (optional) and tap <strong>"Submit Order After Payment"</strong></li>
              <li>TradingView indicator access will be granted to your username shortly</li>
            </ol>
          </div>

          {/* Submit Button */}
          <Button
            onClick={handleSubmit}
            disabled={uploading}
            className="w-full bg-primary hover:bg-primary-glow text-primary-foreground py-6 text-lg shadow-neon font-bold"
          >
            {uploading ? 'Submitting...' : 'Submit Order After Payment'}
          </Button>

          {/* Payment Apps */}
          <div className="pt-2">
            <p className="text-xs text-muted-foreground text-center">
              Accepted payment methods: UPI, Google Pay, PhonePe, Paytm, BHIM, Cred
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutQR;
