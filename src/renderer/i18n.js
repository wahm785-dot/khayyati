(function (root) {
  // key: [Arabic, English]
  const S = {
    appName: ['خياطتي', 'My Tailor'], dashboard: ['الرئيسية', 'Home'], customers: ['العملاء', 'Customers'], newOrder: ['فاتورة جديدة', 'New invoice'],
    production: ['الإنتاج', 'Production'], settings: ['الإعدادات', 'Settings'], unlock: ['دخول المدير', 'Manager login'], lock: ['قفل', 'Lock'],
    password: ['كلمة المرور', 'Password'], newPassword: ['كلمة مرور جديدة', 'New password'], save: ['حفظ', 'Save'], cancel: ['إلغاء', 'Cancel'], add: ['إضافة', 'Add'],
    welcome: ['أهلاً، جهّز محلك', 'Welcome, set up your shop'], start: ['ابدأ', 'Start'], shopName: ['اسم المحل', 'Shop name'], currency: ['العملة', 'Currency'],
    language: ['اللغة', 'Language'], backupDir: ['مجلد النسخ الاحتياطي', 'Backup folder'], choose: ['اختيار المجلد', 'Choose folder'], backupNow: ['انسخ الآن', 'Back up now'],
    restore: ['استرجاع نسخة', 'Restore a backup'], restoreConfirm: ['سيتم استبدال البيانات الحالية بالنسخة المختارة. متأكد؟', 'Current data will be replaced by the chosen backup. Sure?'],
    backupFailed: ['تنبيه: النسخ الاحتياطي ما تم. تأكد من المجلد في الإعدادات.', 'Warning: backup failed. Check the folder in Settings.'],
    done: ['تم', 'Done'], late: ['متأخر', 'Late'], dueToday: ['تسليم اليوم', 'Due today'], dueTomorrow: ['تسليم بكرة', 'Due tomorrow'], readyList: ['جاهز للتسليم', 'Ready for pickup'],
    outstanding: ['المبالغ الباقية', 'Outstanding'], none: ['لا يوجد', 'Nothing here'], name: ['الاسم', 'Name'], phone: ['الجوال', 'Phone'], notes: ['ملاحظات', 'Notes'],
    search: ['بحث بالاسم أو الجوال', 'Search by name or phone'], newCustomer: ['عميل جديد', 'New customer'], measurements: ['المقاسات', 'Measurements'], orders: ['الطلبات', 'Orders'],
    customer: ['العميل', 'Customer'], garment: ['نوع القطعة', 'Garment'], fabric: ['القماش', 'Fabric'], price: ['سعر القطعة', 'Price per piece'], qty: ['العدد', 'Quantity'], deposit: ['العربون', 'Deposit'],
    dueDate: ['موعد التسليم', 'Due date'], createdDate: ['تاريخ الطلب', 'Order date'], addItem: ['إضافة قطعة', 'Add item'], remove: ['حذف', 'Remove'], createOrder: ['حفظ الطلب', 'Create order'],
    shopPhone: ['جوال المحل', 'Shop phone'], taxNumber: ['الرقم الضريبي', 'Tax number'],
    collar: ['تفاصيل الرقبة', 'Collar details'], placket: ['الجبزور', 'Placket'], cuff: ['تفاصيل الكبك', 'Cuff details'], sleeve: ['تفاصيل الكم', 'Sleeve details'], pocket: ['الجيب', 'Pocket'],
    cut: ['نوع الثوب', 'Thobe type'], cuffType: ['الكم', 'Sleeve end'], collarType: ['نوع الرقبة', 'Collar type'], stitch: ['الخياطة (حباكة...)', 'Stitch'], cutDate: ['تاريخ التفصيل', 'Cutting date'], customerNo: ['رقم العميل', 'Customer no.'],
    invoiceNo: ['رقم الفاتورة', 'Invoice no.'], garmentCount: ['عدد الثياب بالفاتورة', 'Garments on invoice'], count: ['العدد', 'Count'],
    itemName: ['اسم الصنف', 'Item'], tailor: ['الخياط', 'Tailor'], cutter: ['القصاص', 'Cutter'],
    desk: ['الفاتورة', 'Invoice'], deskNew: ['جديد', 'New'], copyFrom: ['اضافة من', 'Copy last'], editSizes: ['تعديل المقاسات', 'Update measurements'],
    saveInvoice: ['حفظ الفاتورة', 'Save invoice'], find: ['بحث', 'Find'], reload: ['تحديث', 'Reload'], prev: ['السابق', 'Previous'], next: ['التالي', 'Next'],
    customerInvoice: ['أصدار فاتورة العميل', 'Customer invoice'], printSizes: ['طباعة المقاسات', 'Print measurements'], exit: ['خروج', 'Exit'],
    phone1: ['هاتف العميل 1', 'Phone 1'], phone2: ['هاتف العميل 2', 'Phone 2'], customerName: ['اسم العميل', 'Customer name'], refNo: ['رقم المرجع', 'Reference'],
    taxNo: ['الرقم الضريبي للعميل', 'Customer tax no.'], invoiceValue: ['قيمة الفاتورة', 'Value'], discount: ['الخصم', 'Discount'], vat: ['القيمة المضافة', 'VAT'],
    vatIncluded: ['منها القيمة المضافة', 'Including VAT'], vatRate: ['نسبة الضريبة % (ضمن السعر)', 'VAT % (included in price)'], payMethod: ['طريقة الدفع', 'Payment'],
    pieces: ['عدد القطع', 'Pieces'], requests: ['عدد الطلبات', 'Requests'], addRequest: ['اضافة طلب', 'Add request'], request: ['رقم الطلب', 'Request'],
    hijri: ['الموافق بالهجري', 'Hijri'], cutterName: ['اسم القصاص', 'Cutter'], tailorName: ['اسم الخياط', 'Tailor'], fabricCode: ['رقم صنف القماش', 'Fabric code'],
    fabricName: ['اسم صنف القماش', 'Fabric name'], fabricType: ['نوع القماش', 'Fabric type'], fabricQty: ['كمية القماش المستهلكة', 'Fabric used'],
    stitchType: ['نوع الخياط', 'Stitching'], payments: ['الدفعات والمراحل', 'Payments and stages'], saved: ['انحفظت الفاتورة', 'Saved'], lineTotal: ['اجمالي الطلب', 'Request total'],
    updateAvailable: ['يوجد تحديث للبرنامج', 'An update is available'], updateInstall: ['حدّث وأعد التشغيل', 'Update and restart'], updateDownload: ['تنزيل التحديث', 'Download update'],
    invoiceDate: ['تاريخ الفاتورة', 'Invoice date'], shortcuts: ['الاختصارات', 'Shortcuts'], pictures: ['صور التفصيل', 'Details'], serviceType: ['نوع الخدمة', 'Service'],
    net: ['الصافي', 'Net'], SAVE_FIRST: ['احفظ الفاتورة أولاً', 'Save the invoice first'],
    order: ['طلب', 'Order'], total: ['الإجمالي', 'Total'], paid: ['المدفوع', 'Paid'], balance: ['الباقي', 'Balance'], addPayment: ['تسجيل دفعة', 'Add payment'], amount: ['المبلغ', 'Amount'],
    stage: ['المرحلة', 'Stage'], worker: ['العامل', 'Worker'], all: ['الكل', 'All'], receipt: ['طباعة الفاتورة', 'Print invoice'], ticket: ['طباعة الورقة', 'Print sheet'],
    whatsapp: ['رسالة واتساب', 'WhatsApp message'], readyMsg: ['السلام عليكم، طلبك رقم {id} جاهز للاستلام. {shop}', 'Hello, your order #{id} is ready for pickup. {shop}'],
    deliver: ['تسليم الطلب', 'Mark delivered'], deliverConfirm: ['عليه مبلغ باقي. تسلّم الطلب؟', 'There is an unpaid balance. Deliver anyway?'],
    cancelOrder: ['إلغاء الطلب', 'Cancel order'], cancelConfirm: ['متأكد من إلغاء الطلب؟', 'Cancel this order?'],
    workers: ['العمال', 'Workers'], active: ['نشط', 'Active'], garmentTypes: ['أنواع القطع والمقاسات', 'Garment types'], fieldsHint: ['المقاسات، مفصولة بفاصلة', 'Measurements, comma separated'],
    received: ['مستلمة', 'Received'], embroidery: ['تطريز', 'Embroidery'], stitching: ['خياطة', 'Stitching'], handwork: ['شغل يدوي', 'Handwork'], finishing: ['تشطيب', 'Finishing'],
    ready: ['جاهزة', 'Ready'], delivered: ['مسلّمة', 'Delivered'], open: ['قيد العمل', 'In progress'], cancelled: ['ملغي', 'Cancelled'],
    NAME_REQUIRED: ['اكتب الاسم', 'Enter a name'], PHONE_REQUIRED: ['اكتب رقم الجوال', 'Enter a phone number'], DUPLICATE_PHONE: ['رقم الجوال مسجل لعميل ثاني', 'Phone already belongs to another customer'],
    BAD_AMOUNT: ['المبلغ غير صحيح أو أكبر من المطلوب', 'Amount is invalid or too high'], BAD_DATE: ['اختر موعد التسليم', 'Choose a due date'], NO_ITEMS: ['أضف قطعة على الأقل', 'Add at least one item'],
    NO_CUSTOMER: ['اختر العميل', 'Choose a customer'], TOO_SHORT: ['كلمة المرور 4 خانات على الأقل', 'Password needs 4 characters or more'], WRONG_PASSWORD: ['كلمة المرور غلط', 'Wrong password'],
    LOCKED: ['يحتاج دخول المدير', 'Manager login needed'], BACKUP_DIR_MISSING: ['مجلد النسخ غير موجود', 'Backup folder not found'], BAD_BACKUP: ['الملف ليس نسخة صالحة', 'Not a valid backup file'],
    BAD_STAGE: ['مرحلة غير صحيحة', 'Invalid stage'], CANCELLED: ['الطلب ملغي', 'Order is cancelled'], NOT_FOUND: ['غير موجود', 'Not found'], ERROR: ['صار خطأ', 'Something went wrong'],
  };
  const DICT = { ar: {}, en: {} };
  for (const [k, [ar, en]] of Object.entries(S)) { DICT.ar[k] = ar; DICT.en[k] = en; }
  const translator = lang => k => (DICT[lang] || DICT.ar)[k] ?? k;
  const api = { DICT, translator };
  if (typeof module === 'object') module.exports = api; else root.i18n = api;
})(this);
