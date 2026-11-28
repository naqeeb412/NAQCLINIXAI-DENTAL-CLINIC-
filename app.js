// =========================================================================
// ملف الجافاسكربت الرئيسي لتطبيق Dentbook و NAQCLINIXAI - (نسخة الإنتاج)
// =========================================================================

// ==========================================
// 1. قوالب العرض (UI Templates)
// ==========================================
function renderPost(post, currentUser) {
    const isAuthor = currentUser && currentUser.uid === post.authorId;
    
    return `
        <div class="panel" style="margin-bottom:15px; padding:15px;">
            <div style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
                <img src="${post.authorAvatar || 'default-avatar.png'}" style="width:40px; height:40px; border-radius:50%; object-fit:cover;">
                <div>
                    <b style="color:var(--gold);">${post.authorName || 'مستخدم'}</b>
                    <div style="font-size:10px; color:var(--muted);">${post.date || 'الآن'}</div>
                </div>
            </div>
            
            <p style="margin-bottom:10px;">${post.content}</p>
            ${post.image ? `<img src="${post.image}" style="width:100%; border-radius:10px; margin-bottom:10px;">` : ''}
            
            <!-- أزرار التفاعل -->
            <div style="display:flex; gap:10px; border-top:1px solid var(--bd); padding-top:10px; margin-top:10px; flex-wrap:wrap; font-size:11px;">
                <button class="btn-outline" onclick="toggleLike('${post.id}', 'like')" style="flex:1; border:none; background:transparent; color:var(--muted);">
                    👍 إعجاب (${post.likes || 0})
                </button>
                <button class="btn-outline" onclick="toggleLike('${post.id}', 'dislike')" style="flex:1; border:none; background:transparent; color:var(--muted);">
                    👎 عدم إعجاب (${post.dislikes || 0})
                </button>
                <button class="btn-outline" onclick="viewUserProfile('${post.authorId}')" style="flex:1; border:none; background:transparent; color:var(--gold);">
                    👁️ الملف
                </button>
                ${!isAuthor ? `
                <button class="btn-outline" onclick="sendFriendRequest('${post.authorId}')" style="flex:1; border:none; background:transparent; color:var(--gold);">
                    ➕ صديق
                </button>` : ''}
            </div>
            
            <!-- صندوق التعليقات -->
            <div style="margin-top:10px;">
                <div style="display:flex; gap:5px;">
                    <input type="text" id="commentInput-${post.id}" placeholder="اكتب تعليقاً..." style="flex:1; padding:8px; border-radius:8px; border:1px solid var(--bd); background:var(--card2); color:#fff; font-size:12px;">
                    <button class="btn-save" onclick="submitComment('${post.id}', document.getElementById('commentInput-${post.id}'))" style="padding:8px 12px; font-size:12px;">نشر</button>
                </div>
                <div id="commentsList-${post.id}" style="margin-top:8px; padding-right:10px; font-size:12px;"></div>
            </div>
        </div>
    `;
}

// ==========================================
// 2. أكواد Dentbook (المنشورات، الإعجاب، التعليق)
// ==========================================

// إنشاء منشور جديد
async function createPost() {
    const user = firebase.auth().currentUser;
    const contentInput = document.getElementById('postInput');
    const content = contentInput ? contentInput.value.trim() : '';

    if (!user) return alert("يجب تسجيل الدخول أولاً");
    if (!content) return alert("لا يمكن نشر منشور فارغ");

    try {
        await firebase.firestore().collection("posts").add({
            content: content,
            authorId: user.uid,
            authorName: user.displayName || "مستخدم",
            authorAvatar: user.photoURL || "",
            date: new Date().toLocaleString('ar-EG'),
            likes: 0,
            dislikes: 0,
            likedBy: [],
            dislikedBy: [],
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        if (contentInput) contentInput.value = ""; // تفريغ الحقل
        loadPosts(); // تحديث القائمة
    } catch (error) {
        console.error("خطأ في النشر:", error);
        alert("حدث خطأ أثناء النشر");
    }
}

async function loadPosts() {
    const container = document.getElementById('postsList'); 
    if (!container) return; 

    container.innerHTML = '<div style="text-align:center; color:var(--gold); padding:20px;">⏳ جاري تحميل المنشورات...</div>';

    try {
        const snapshot = await firebase.firestore().collection("posts").orderBy("timestamp", "desc").get();
        container.innerHTML = ''; 

        if (snapshot.empty) {
            container.innerHTML = '<div class="empty">لا توجد منشورات بعد. كن أول من ينشر!</div>';
            return;
        }

        const currentUser = firebase.auth().currentUser;

        snapshot.forEach(doc => {
            const post = doc.data();
            post.id = doc.id; 
            container.innerHTML += renderPost(post, currentUser);
        });
    } catch (error) {
        console.error("خطأ في جلب المنشورات:", error);
        container.innerHTML = '<div style="color:var(--err); text-align:center;">حدث خطأ أثناء تحميل المنشورات.</div>';
    }
}

async function toggleLike(postId, type) {
    const user = firebase.auth().currentUser;
    if (!user) return alert("يجب تسجيل الدخول أولاً");

    const postRef = firebase.firestore().collection("posts").doc(postId);
    
    try {
        await firebase.firestore().runTransaction(async (transaction) => {
            const postDoc = await transaction.get(postRef);
            if (!postDoc.exists) return;

            const data = postDoc.data();
            let likes = data.likes || 0;
            let dislikes = data.dislikes || 0;
            let likedBy = data.likedBy || [];
            let dislikedBy = data.dislikedBy || [];

            if (type === 'like') {
                if (likedBy.includes(user.uid)) {
                    likes -= 1;
                    likedBy = likedBy.filter(id => id !== user.uid);
                } else {
                    likes += 1;
                    likedBy.push(user.uid);
                    if (dislikedBy.includes(user.uid)) {
                        dislikes -= 1;
                        dislikedBy = dislikedBy.filter(id => id !== user.uid);
                    }
                }
            } else if (type === 'dislike') {
                if (dislikedBy.includes(user.uid)) {
                    dislikes -= 1;
                    dislikedBy = dislikedBy.filter(id => id !== user.uid);
                } else {
                    dislikes += 1;
                    dislikedBy.push(user.uid);
                    if (likedBy.includes(user.uid)) {
                        likes -= 1;
                        likedBy = likedBy.filter(id => id !== user.uid);
                    }
                }
            }

            transaction.update(postRef, { likes, dislikes, likedBy, dislikedBy });
        });
        loadPosts(); 
    } catch (error) {
        console.error("خطأ في التفاعل:", error);
    }
}

async function submitComment(postId, inputElement) {
    const user = firebase.auth().currentUser;
    const text = inputElement.value.trim();
    if (!text || !user) return;

    try {
        await firebase.firestore().collection("posts").doc(postId).collection("comments").add({
            text: text,
            authorId: user.uid,
            authorName: user.displayName || "مستخدم",
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        inputElement.value = ""; 
        alert("تم إضافة التعليق بنجاح");
    } catch (error) {
        console.error("خطأ في التعليق:", error);
    }
}

// ==========================================
// 3. أكواد الأصدقاء (إرسال، قبول، رفض)
// ==========================================

async function sendFriendRequest(targetUserId) {
    const user = firebase.auth().currentUser;
    if (!user || user.uid === targetUserId) return;

    try {
        const existing = await firebase.firestore().collection("friendRequests")
            .where("from", "==", user.uid)
            .where("to", "==", targetUserId)
            .where("status", "==", "pending").get();

        if (!existing.empty) return alert("الطلب مرسل بالفعل، بانتظار الموافقة");

        await firebase.firestore().collection("friendRequests").add({
            from: user.uid,
            fromName: user.displayName || "مستخدم",
            to: targetUserId,
            status: "pending",
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        alert("تم إرسال طلب الصداقة بنجاح!");
    } catch (error) {
        console.error("خطأ في إرسال الطلب:", error);
    }
}

async function loadFriendRequests() {
    const user = firebase.auth().currentUser;
    const container = document.getElementById('incomingRequests'); 
    if (!user || !container) return;

    container.innerHTML = '⏳ جاري التحميل...';

    try {
        const snapshot = await firebase.firestore().collection("friendRequests")
            .where("to", "==", user.uid)
            .where("status", "==", "pending")
            .get();
            
        container.innerHTML = '';
        
        if (snapshot.empty) {
            container.innerHTML = '<div style="color:var(--muted); font-size:12px;">لا توجد طلبات جديدة</div>';
            return;
        }

        snapshot.forEach(doc => {
            const req = doc.data();
            container.innerHTML += `
                <div class="appt-card" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <b>${req.fromName || 'مستخدم'}</b>
                    <div style="display:flex; gap:5px;">
                        <button class="btn-save" onclick="respondToFriendRequest('${doc.id}', 'accept')" style="padding:4px 10px; font-size:11px;">قبول</button>
                        <button class="btn-danger" onclick="respondToFriendRequest('${doc.id}', 'reject')" style="padding:4px 10px; font-size:11px;">رفض</button>
                    </div>
                </div>
            `;
        });
    } catch (error) {
        console.error("خطأ في جلب الطلبات:", error);
        container.innerHTML = 'خطأ في التحميل';
    }
}

async function respondToFriendRequest(requestId, action) {
    const user = firebase.auth().currentUser;
    const requestRef = firebase.firestore().collection("friendRequests").doc(requestId);

    try {
        const requestDoc = await requestRef.get();
        if (!requestDoc.exists) return;
        const requestData = requestDoc.data();

        if (action === 'accept') {
            await requestRef.update({ status: "accepted" });
            await firebase.firestore().collection("friends").add({
                users: [user.uid, requestData.from],
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            alert("تم قبول الصداقة!");
        } else {
            await requestRef.update({ status: "rejected" });
            alert("تم رفض الطلب.");
        }
        loadFriendRequests(); 
    } catch (error) {
        console.error("خطأ في الرد:", error);
    }
}

// ==========================================
// 4. أكواد ملفات المستخدمين (Dentbook Profile)
// ==========================================

async function loadAllUsers() {
    const container = document.getElementById('usersList'); 
    if (!container) return;
    
    container.innerHTML = '<div style="color:var(--gold)">⏳ جاري التحميل...</div>';
    
    try {
        const snapshot = await firebase.firestore().collection("users").get();
        container.innerHTML = '';
        
        snapshot.forEach(doc => {
            const u = doc.data();
            container.innerHTML += `
                <div class="panel" style="display:flex; align-items:center; gap:10px; margin-bottom:10px;">
                    <img src="${u.avatar || 'default-avatar.png'}" style="width:50px; height:50px; border-radius:50%; object-fit:cover;">
                    <div style="flex:1;">
                        <b style="color:var(--gold); font-size:14px; display:block;">${u.name || 'مستخدم'}</b>
                        <span style="font-size:11px; color:var(--muted);">${u.bio || 'طبيب أسنان'}</span>
                    </div>
                    <button class="btn-outline" style="font-size:11px;" onclick="viewUserProfile('${doc.id}')">👁️ زيارة</button>
                </div>
            `;
        });
    } catch (error) {
        console.error("خطأ في جلب المستخدمين:", error);
        container.innerHTML = 'خطأ في التحميل';
    }
}

async function viewUserProfile(targetUserId) {
    if(typeof showSection === "function") showSection('dentbookProfile'); 
    
    try {
        const userDoc = await firebase.firestore().collection("users").doc(targetUserId).get();
        if (!userDoc.exists) return alert("المستخدم غير موجود");
        
        const data = userDoc.data();
        
        document.getElementById('profAvatar').src = data.avatar || 'default-avatar.png';
        if(document.getElementById('profCover')) {
             document.getElementById('profCover').style.backgroundImage = `url(${data.cover || ''})`;
        }
        if(document.getElementById('bioText')) {
            document.getElementById('bioText').value = data.bio || 'لا يوجد وصف';
            document.getElementById('bioText').disabled = true;
        }
        
        const saveBtn = document.querySelector('#sec-dentbookProfile .btn-save');
        if(saveBtn) saveBtn.style.display = 'none';
        
        let addFriendBtn = document.getElementById('addFriendBtn');
        if(!addFriendBtn) {
            addFriendBtn = document.createElement('button');
            addFriendBtn.id = 'addFriendBtn';
            addFriendBtn.className = 'btn-save';
            addFriendBtn.style.marginTop = '10px';
            document.getElementById('bioText').parentNode.appendChild(addFriendBtn);
        }
        addFriendBtn.style.display = 'block';
        addFriendBtn.textContent = '➕ إضافة صديق';
        addFriendBtn.onclick = () => sendFriendRequest(targetUserId);
        
    } catch (error) {
        console.error("خطأ في جلب الملف:", error);
    }
}

// ==========================================
// 5. أكواد الدردشة الخاصة (DentChat)
// ==========================================
let currentChatUnsubscribe = null;

async function openPrivateChat(targetUserId, targetUserName) {
    const user = firebase.auth().currentUser;
    if (!user) return;

    document.getElementById('chatWithName').textContent = targetUserName;
    document.getElementById('privateChatInput').disabled = false;
    document.getElementById('btnSendPrivate').disabled = false;
    
    // إنشاء معرف فريد للغرفة (يتم ترتيب الـ UID لضمان أن الغرفة واحدة للطرفين)
    const chatId = user.uid < targetUserId ? `${user.uid}_${targetUserId}` : `${targetUserId}_${user.uid}`;
    window.currentChatId = chatId;
    window.currentReceiverId = targetUserId;
    
    const chatBody = document.getElementById('privateChatBody');
    chatBody.innerHTML = ''; 

    if (currentChatUnsubscribe) currentChatUnsubscribe();

    currentChatUnsubscribe = firebase.firestore().collection("private_chats")
        .doc(chatId)
        .collection("messages")
        .orderBy("timestamp", "asc")
        .onSnapshot((snapshot) => {
            chatBody.innerHTML = '';
            snapshot.forEach((doc) => {
                const msg = doc.data();
                const isMe = msg.senderId === user.uid;
                
                const msgDiv = document.createElement('div');
                msgDiv.style.cssText = `max-width: 80%; padding: 8px 12px; border-radius: 10px; margin-bottom: 5px; font-size: 13px; 
                    ${isMe ? 'align-self: flex-end; background: var(--gold); color: #000;' : 'align-self: flex-start; background: var(--card2); color: #fff;'}`;
                msgDiv.textContent = msg.text;
                chatBody.appendChild(msgDiv);
            });
            chatBody.scrollTop = chatBody.scrollHeight; 
        });
}

async function sendPrivateMessage() {
    const input = document.getElementById('privateChatInput');
    const text = input.value.trim();
    const user = firebase.auth().currentUser;
    
    if (!text || !window.currentChatId) return;

    input.value = ''; 

    try {
        await firebase.firestore().collection("private_chats")
            .doc(window.currentChatId)
            .collection("messages")
            .add({
                text: text,
                senderId: user.uid,
                receiverId: window.currentReceiverId,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
        await firebase.firestore().collection("private_chats").doc(window.currentChatId).set({
            lastMessage: text,
            lastTimestamp: firebase.firestore.FieldValue.serverTimestamp(),
            users: [user.uid, window.currentReceiverId]
        }, { merge: true });
        
    } catch (error) {
        console.error("خطأ في إرسال الرسالة:", error);
    }
}

// ==========================================
// 6. أكواد إعدادات API (حفظ، تحميل، اختبار)
// ==========================================

function saveApiKeys() {
    const geminiKey = document.getElementById('geminiApiKey').value.trim();
    const replicateKey = document.getElementById('replicateApiKey').value.trim();

    if (geminiKey) localStorage.setItem('gemini_api_key', geminiKey);
    if (replicateKey) localStorage.setItem('replicate_api_key', replicateKey);

    alert("✅ تم حفظ المفاتيح بنجاح في هذا المتصفح!");
}

function loadApiKeys() {
    const savedGemini = localStorage.getItem('gemini_api_key');
    const savedReplicate = localStorage.getItem('replicate_api_key');

    if (savedGemini && document.getElementById('geminiApiKey')) {
        document.getElementById('geminiApiKey').value = savedGemini;
    }
    if (savedReplicate && document.getElementById('replicateApiKey')) {
        document.getElementById('replicateApiKey').value = savedReplicate;
    }
}

async function testGeminiKey() {
    const key = document.getElementById('geminiApiKey').value.trim() || localStorage.getItem('gemini_api_key');
    if (!key) return alert("الرجاء إدخال مفتاح Gemini أولاً.");
    
    try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-pro:generateContent?key=${key}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: "Say OK" }] }] })
        });
        if (response.ok) alert("✅ مفتاح Gemini يعمل بنجاح!");
        else alert("❌ فشل الاتصال. تأكد من صحة المفتاح.");
    } catch (e) { alert("❌ خطأ في الشبكة."); }
}

async function testReplicateKey() {
    const key = document.getElementById('replicateApiKey').value.trim() || localStorage.getItem('replicate_api_key');
    if (!key) return alert("الرجاء إدخال مفتاح Replicate أولاً.");

    try {
        const response = await fetch('https://api.replicate.com/v1/account', {
            headers: { 'Authorization': `Token ${key}` }
        });
        if (response.ok) alert("✅ مفتاح Replicate يعمل بنجاح!");
        else alert("❌ فشل الاتصال. تأكد من صحة المفتاح.");
    } catch (e) { alert("❌ خطأ في الشبكة."); }
}

// ==========================================
// 7. التهيئة عند تحميل الصفحة
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
    loadApiKeys(); // تحميل مفاتيح API

    if (typeof firebase !== 'undefined') {
        firebase.auth().onAuthStateChanged((user) => {
            if (user) {
                setTimeout(() => {
                    loadPosts();
                    loadFriendRequests();
                }, 1000);
            }
        });
    }
});
