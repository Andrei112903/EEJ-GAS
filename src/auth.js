import { auth, db } from './firebase-config.js';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "firebase/auth";
import { doc, setDoc, getDoc } from "firebase/firestore";

// Register Function
export async function registerUser(fullname, email, password) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        let role = "operator";
        let status = "pending"; // Default status

        // FORCE Admin for specific email
        if (email === "johnandreiafable@gmail.com") {
            role = "admin";
            status = "approved"; // Admin is always approved
        }

        // Save extra details in Firestore
        await setDoc(doc(db, "users", user.uid), {
            fullname: fullname,
            email: email,
            role: role,
            status: status,
            createdAt: new Date()
        });

        return { success: true, user: user };
    } catch (error) {
        return { success: false, message: error.message };
    }
}

// Login Function
export async function loginUser(email, password) {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Fetch role and status
        let role = "operator"; // Default role
        let status = "pending"; // Default status to be safe

        try {
            const docRef = await getDoc(doc(db, "users", user.uid));
            if (docRef.exists()) {
                const data = docRef.data();
                role = data.role;
                status = data.status || 'approved'; // Backwards compatibility: if no status, assume approved (or pending? better approved for existing users)
                // Actually, let's assume 'approved' for existing users to avoid locking them out.
            } else {
                console.warn("No user document found in Firestore, defaulting to operator/pending.");
            }
        } catch (dbError) {
            console.error("Firestore Error (taking default role):", dbError);
            // We continue as operator if DB read fails (e.g. permission issue or network)
        }

        // CHECK STATUS
        if (status === 'pending' && role !== 'admin') {
            await signOut(auth); // Log them out immediately
            return { success: false, message: "Account pending approval. Please contact Admin." };
        }

        return { success: true, role: role, user: user };
    } catch (error) {
        console.error("Login Error Details:", error);
        return { success: false, message: error.code + ": " + error.message };
    }
}

// Logout Function
export async function logoutUser() {
    try {
        await signOut(auth);
        window.location.href = "/index.html";
    } catch (error) {
        console.error("Logout Error:", error);
    }
}

// Auth State Observer
export function initAuthObserver() {
    onAuthStateChanged(auth, (user) => {
        if (user) {
            console.log("User is signed in:", user.email);
            // Optional: Redirect if on login page?
            // if (window.location.pathname.includes('login.html')) {
            //      window.location.href = "/dashboard.html";
            // }
        } else {
            console.log("User is signed out");
        }
    });
}

// Verify Password (for critical actions)
export async function verifyAdminPassword(password) {
    const user = auth.currentUser;
    if (!user) return false;

    try {
        // We can't easily get the email if not stored, 
        // but auth.currentUser.email should be available.
        if (!user.email) throw new Error("Current user email not found.");

        // Re-authenticate or just Sign In check (Sign In is easier if we don't want to deal with Credential object creation details here)
        // Actually, signInWithEmailAndPassword will refresh the tokens.
        await signInWithEmailAndPassword(auth, user.email, password);
        return true;
    } catch (error) {
        console.error("Password Verification Failed:", error);
        return false;
    }
}
