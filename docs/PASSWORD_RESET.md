# Password management and recovery

## English

### Change your password

Sign in, select **Change password** from the key button in the left navigation footer, then enter your current password and a new password twice. Use at least 8 characters. The password cannot equal your username or current password. Changing it signs out the account's other sessions.

### Administrator reset

An administrator can open **Users**, choose the account's action menu, then **Set temporary password**. Leave the field blank to generate a strong password, or enter one. Copy and share the result securely; it is shown once. The user must change it at next sign-in. The administrator can also send the existing email reset link.

### Local recovery from a terminal

Open PowerShell or Command Prompt. The default install folder is `%LOCALAPPDATA%\Programs\Tickin`; open it with `explorer "$env:LOCALAPPDATA\Programs\Tickin"` in PowerShell or `explorer "%LOCALAPPDATA%\Programs\Tickin"` in Command Prompt. Run the command from that folder:

```powershell
.\Tickin.exe --help
.\Tickin.exe --list-users
.\Tickin.exe --reset-password --generate
.\Tickin.exe --reset-password --user hradmin
.\Tickin.exe --reset-password --user hradmin --password "a-new-private-password"
.\Tickin.exe --reset-password --data-dir "D:\TickinData" --generate
```

Command Prompt uses the same commands without the leading `.` and `\`, for example `Tickin.exe --reset --generate`. `--reset` aliases `--reset-password`. Without `--generate` or `--password`, the app asks for the new password twice using hidden input. A generated password is temporary and must be changed at next login. `--password` may remain in shell history; use hidden interactive input or `--generate` where possible. `--version` prints the installed version. Recovery works against the same data directory as the app and uses the same password hashing, policy, audit and session invalidation.

The command can be run while Tickin is open. If a different `--data-dir` is requested while another instance is running, close Tickin first. Recovery results are written to the data folder's `logs/password-reset.log`; passwords are not written to that log. GUI-subsystem Windows builds may show a native message box when no parent console is available.

### Security and troubleshooting

After five failed attempts for an account, sign-in is locked for 15 minutes by default. These values can be changed with `LOGIN_MAX_ATTEMPTS` and `LOGIN_LOCK_MINUTES`; bounds are enforced. An administrator can unlock the account in **Users**. Password changes and resets invalidate existing sessions. Anyone with operating-system access to the Tickin data folder can also recover the system locally; protect that folder and the Windows account.

If the app cannot start its embedded database, check `%APPDATA%\Tickin\logs\desktop.log`, `api.log` and `postgres.log`. Make sure the data folder is writable, then close any other Tickin process and retry. Use `--data-dir` only when targeting a known data folder. Do not remove or replace the `db` folder.

## العربية

### تغيير كلمة المرور

سجّل الدخول، ثم اختر **تغيير كلمة المرور** من زر المفتاح أسفل شريط التنقل. أدخل كلمة المرور الحالية والجديدة مرتين. يجب أن تتكون الجديدة من 8 أحرف على الأقل، وألا تطابق اسم المستخدم أو كلمة المرور الحالية. يؤدي التغيير إلى إنهاء جلسات الحساب الأخرى.

### إعادة التعيين بواسطة مسؤول النظام

يفتح مسؤول النظام صفحة **المستخدمون**، ثم قائمة إجراءات الحساب ويختار **تعيين كلمة مرور مؤقتة**. اترك الحقل فارغًا لإنشاء كلمة قوية تلقائيًا أو أدخل كلمة بنفسك. انسخها وشاركها بطريقة آمنة؛ ستظهر مرة واحدة فقط، وسيُطلب من المستخدم تغييرها عند تسجيل الدخول. يمكن للمسؤول أيضًا إرسال رابط إعادة التعيين بالبريد الإلكتروني.

### الاستعادة محليًا من الطرفية

افتح PowerShell أو موجه الأوامر. مجلد التثبيت الافتراضي هو `%LOCALAPPDATA%\Programs\Tickin`. افتح PowerShell في المجلد ثم نفّذ:

```powershell
.\Tickin.exe --help
.\Tickin.exe --list-users
.\Tickin.exe --reset-password --generate
.\Tickin.exe --reset-password --user hradmin
.\Tickin.exe --reset-password --data-dir "D:\TickinData" --generate
```

يقبل البرنامج `--reset` كاسم مختصر. من دون `--generate` أو `--password` سيطلب كلمة المرور الجديدة مرتين بإدخال مخفي. كلمة المرور العشوائية مؤقتة ويجب تغييرها عند تسجيل الدخول. قد يُحفظ الخيار `--password` في سجل الطرفية؛ استخدم الإدخال المخفي أو التوليد التلقائي. يعمل الاسترداد على مجلد بيانات التطبيق نفسه ويستخدم آلية التشفير والسياسة والتدقيق وإبطال الجلسات ذاتها.

يمكن تشغيل الأمر والتطبيق مفتوح. إذا كان مجلد البيانات المطلوب مختلفًا، أغلق التطبيق أولًا. تُسجّل نتيجة العملية في `logs/password-reset.log` داخل مجلد البيانات، ولا تُسجّل كلمات المرور. عند عدم توفر طرفية في نسخة Windows قد تظهر رسالة نظام.

### الأمان واستكشاف الأخطاء

بعد خمس محاولات فاشلة للحساب، يُقفل تسجيل الدخول 15 دقيقة افتراضيًا. يمكن تغيير القيمتين `LOGIN_MAX_ATTEMPTS` و`LOGIN_LOCK_MINUTES` ضمن الحدود المسموح بها. يستطيع المسؤول فتح القفل من صفحة **المستخدمون**. تؤدي تغييرات كلمات المرور إلى إنهاء الجلسات القائمة. من لديه وصول مباشر إلى مجلد بيانات Tickin عبر نظام التشغيل يستطيع استعادة الوصول محليًا؛ احمِ حساب Windows والمجلد.

إذا تعذر تشغيل قاعدة البيانات المضمنة، راجع `desktop.log` و`api.log` و`postgres.log` داخل مجلد بيانات Tickin. تأكد من صلاحية الكتابة، وأغلق أي عملية Tickin أخرى ثم أعد المحاولة. لا تحذف مجلد `db` ولا تستبدله.
