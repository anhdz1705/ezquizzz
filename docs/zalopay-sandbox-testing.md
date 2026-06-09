# ZaloPay Sandbox Testing

Hướng dẫn này dùng cho luồng Teacher Subscription của EZQuizzz.

## 1. Chuẩn bị cấu hình

Trong `server/.env`, thay placeholder bằng thông tin sandbox hợp lệ:

```env
PAYMENT_PROVIDER=zalopay
ZALOPAY_APP_ID=2554
ZALOPAY_KEY1=<sandbox_key1>
ZALOPAY_KEY2=<sandbox_key2>
ZALOPAY_CREATE_ORDER_ENDPOINT=https://sb-openapi.zalopay.vn/v2/create
ZALOPAY_QUERY_ENDPOINT=https://sb-openapi.zalopay.vn/v2/query
ZALOPAY_CALLBACK_URL=http://localhost:5000/api/payments/zalopay/callback
ZALOPAY_REDIRECT_URL=http://localhost:5173/teacher/payment/result
```

Không commit `ZALOPAY_KEY1` hoặc `ZALOPAY_KEY2`.

## 2. Chạy migration

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe --ssl=0 -u root -P 3307 ezquizz < server\database\migrations\migrate_zalopay_subscription_payment.sql"
```

Kiểm tra bảng:

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe --ssl=0 -u root -P 3307 ezquizz -e ""SHOW COLUMNS FROM payment_transactions;"""
```

## 3. Chạy app local

Terminal backend:

```powershell
npm run dev:server
```

Terminal frontend:

```powershell
npm run dev:client
```

Hoặc chạy chung:

```powershell
npm run dev:full
```

## 4. Test tạo thanh toán từ UI

1. Đăng nhập bằng tài khoản teacher.
2. Vào `/teacher/dashboard`.
3. Mở khu vực AI Credits hoặc modal gói dịch vụ.
4. Chọn `Teacher Pro` hoặc `Organization`.
5. Bấm `Thanh toán với ZaloPay`.
6. Kỳ vọng:
   - Backend tạo bản ghi `payment_transactions.status = pending`.
   - Frontend chuyển sang `order_url` của ZaloPay.
   - Không tạo payment cho gói `Free`.
   - Student không gọi được API tạo payment.

Kiểm tra DB:

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe --ssl=0 -u root -P 3307 ezquizz -e ""SELECT id,user_id,plan_id,provider,amount,status,order_id,payment_url,created_at FROM payment_transactions ORDER BY id DESC LIMIT 5;"""
```

## 5. Test callback thật bằng ngrok

Callback từ ZaloPay server không gọi được `localhost`. Khi cần test callback thật:

```powershell
ngrok http 5000
```

Sau đó cập nhật `server/.env`:

```env
ZALOPAY_CALLBACK_URL=https://<ngrok-domain>/api/payments/zalopay/callback
```

Restart backend rồi tạo lại giao dịch payment mới.

## 6. Test callback bằng Postman

Nếu chưa test được callback từ internet, có thể tự tạo payload hợp lệ bằng `ZALOPAY_KEY2`.

Lấy `order_id` và `amount` từ DB:

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe --ssl=0 -u root -P 3307 ezquizz -e ""SELECT order_id,amount FROM payment_transactions WHERE status='pending' ORDER BY id DESC LIMIT 1;"""
```

Tạo JSON callback hợp lệ:

```powershell
node -e "require('dotenv').config({path:'server/.env'}); const crypto=require('crypto'); const data={app_id:Number(process.env.ZALOPAY_APP_ID),app_trans_id:'<order_id>',app_time:Date.now(),app_user:'teacher',amount:<amount>,embed_data:'{}',item:'[]',zp_trans_id:Date.now(),server_time:Date.now(),channel:38,merchant_user_id:'test'}; const dataStr=JSON.stringify(data); const mac=crypto.createHmac('sha256',process.env.ZALOPAY_KEY2).update(dataStr,'utf8').digest('hex'); console.log(JSON.stringify({data:dataStr,mac,type:1},null,2));"
```

Gửi Postman:

- Method: `POST`
- URL: `http://localhost:5000/api/payments/zalopay/callback`
- Body: raw JSON từ lệnh trên
- Kỳ vọng response:

```json
{
  "return_code": 1,
  "return_message": "success"
}
```

Kiểm tra sau callback:

```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe --ssl=0 -u root -P 3307 ezquizz -e ""SELECT status,provider_transaction_id,paid_at FROM payment_transactions WHERE order_id='<order_id>'; SELECT us.user_id,p.code,p.name,b.monthly_quota,b.remaining_credits,b.used_credits FROM user_subscriptions us JOIN subscription_plans p ON p.id=us.plan_id JOIN ai_credit_balances b ON b.user_id=us.user_id WHERE us.user_id=<teacher_user_id>; SELECT type,amount,balance_after,reason,reference_type,reference_id FROM ai_credit_transactions WHERE reference_type='payment_transaction' ORDER BY id DESC LIMIT 5;"""
```

## 7. Test các case bắt buộc

- Teacher Pro: tạo payment, callback success, subscription thành `Teacher Pro`, credits còn `300`.
- Organization: tạo payment, callback success, subscription thành `Organization`, credits còn `2000`.
- Student gọi create payment: trả `403`.
- `planCode` không hợp lệ: trả `404`.
- `planCode=free`: trả `400`.
- Callback MAC sai: trả `return_code = -1`, không kích hoạt subscription.
- Callback success gọi lại lần 2: vẫn trả success, không thêm credit transaction lần 2.
- Callback amount sai: transaction thành `failed`, không kích hoạt subscription.
- Result page `/teacher/payment/result?orderId=<order_id>` hiển thị đúng trạng thái.

## 8. Lưu ý khi test

- Sau khi đổi `.env`, restart backend.
- Mỗi lần đổi `ZALOPAY_CALLBACK_URL`, tạo payment mới để request gửi sang ZaloPay chứa callback URL mới.
- Không chạy `database_schema.sql`, không drop table/database.
- Nếu `ZALOPAY_KEY1` hoặc `ZALOPAY_KEY2` vẫn là placeholder, backend sẽ báo thiếu cấu hình để tránh tạo request sai.
