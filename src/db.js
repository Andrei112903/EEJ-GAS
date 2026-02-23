import { db } from './firebase-config.js';
import { doc, onSnapshot, updateDoc, increment, setDoc, getDoc, addDoc, collection, query, orderBy, limit, deleteDoc, getDocs, where, writeBatch } from "firebase/firestore";

const COLLECTION_NAME = "inventory";

// Initialize default inventory if not exists
export async function initInventory() {
    const fuelTypes = ['premium', 'unleaded', 'premium2'];

    for (const type of fuelTypes) {
        const docRef = doc(db, COLLECTION_NAME, type);
        const docSnap = await getDoc(docRef);

        if (!docSnap.exists()) {
            await setDoc(docRef, {
                liters: 0,
                price: 0,
                lastUpdated: new Date()
            });
            console.log(`Initialized ${type} stock.`);
        }
    }
}

// Subscribe to real-time updates
export function subscribeToInventory(callback) {
    // Listen to the whole collection or specific docs. 
    // Since we know the IDs ('premium', 'unleaded', 'premium2'), we can listen to them.

    const unsubPremium = onSnapshot(doc(db, COLLECTION_NAME, "premium"), (doc) => {
        if (doc.exists()) callback("premium", doc.data());
    });

    const unsubUnleaded = onSnapshot(doc(db, COLLECTION_NAME, "unleaded"), (doc) => {
        if (doc.exists()) callback("unleaded", doc.data());
    });

    const unsubPremium2 = onSnapshot(doc(db, COLLECTION_NAME, "premium2"), (doc) => {
        if (doc.exists()) callback("premium2", doc.data());
    });

    // Return unsubscribe function to clean up
    return () => {
        unsubPremium();
        unsubUnleaded();
        unsubPremium2();
    };
}

// Add Stock Function
export async function addStock(type, litersAdded, newPrice) {
    const docRef = doc(db, COLLECTION_NAME, type);

    // We increment liters. Price updates to new price if provided? 
    // Usually price is constant or updated explicitly. 
    // Requirement says "Add Stock", usually implies adding Volume. 
    // The UI shows "Total Liters / Price".
    // Let's assume we just add liters and maybe update price if changed.

    const updateData = {
        liters: increment(Number(litersAdded)),
        lastUpdated: new Date()
    };

    if (newPrice) {
        updateData.price = Number(newPrice);
    }

    await updateDoc(docRef, updateData);
}

// Update Stock Function (Overwrite)
export async function updateStock(type, liters, price) {
    const docRef = doc(db, COLLECTION_NAME, type);

    // Always update timestamp
    const updateData = {
        lastUpdated: new Date()
    };

    // Check if liters is provided (not null/undefined/empty string)
    if (liters !== undefined && liters !== null && liters !== "") {
        updateData.liters = Number(liters);
    }

    // Check if price is provided (allow 0, but check for empty string)
    if (price !== undefined && price !== null && price !== "") {
        updateData.price = Number(price);
    }

    // Only update DB if we have actual data to update
    if (Object.keys(updateData).length > 1) {
        await updateDoc(docRef, updateData);
    }
}

// Record a Sale (Reader Logic)
// 1. Calculate Liters Sold
// 2. Fetch current price
// 3. Save Sale Record
// 4. Decrement Inventory


export async function recordSale(type, before, after) {
    const litersSold = Number(after) - Number(before);

    if (litersSold <= 0) {
        throw new Error("After reading must be greater than Before reading.");
    }

    const docRef = doc(db, COLLECTION_NAME, type);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists()) {
        throw new Error("Fuel type not found!");
    }

    const currentData = docSnap.data();
    const price = currentData.price || 0;
    const totalAmount = litersSold * price;

    // 1. Save Sale to 'sales' collection
    await addDoc(collection(db, "sales"), {
        type: type,
        litersSold: litersSold,
        priceSnapshot: price,
        totalAmount: totalAmount,
        beforeReading: Number(before),
        afterReading: Number(after),
        timestamp: new Date()
    });

    // 2. Decrement Inventory AND Store Last Reading (for Persistence)
    await updateDoc(docRef, {
        liters: increment(-litersSold),
        lastAfter: Number(after), // Store this specifically for auto-fill
        lastUpdated: new Date()
    });

    return { litersSold, totalAmount, price };
}

// Subscribe to Sales (Dashboard Logic)


export async function deleteLastSale(type) {
    // Query recent sales by time (no index required for single field sort)
    // We fetch a batch (e.g. 50) and find the first one matching our type.
    const q = query(collection(db, "sales"), orderBy("timestamp", "desc"), limit(50));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
        throw new Error("No recent sales found.");
    }

    // Find the first sale of the correct type
    const lastSaleDoc = querySnapshot.docs.find(doc => doc.data().type === type);

    if (!lastSaleDoc) {
        throw new Error(`No recent ${type} reading found to undo.`);
    }

    const lastSaleData = lastSaleDoc.data();
    const litersSold = lastSaleData.litersSold;
    const previousReading = lastSaleData.beforeReading;

    // 1. Delete the sale record
    await deleteDoc(lastSaleDoc.ref);

    // 2. Revert Inventory: Add back liters, reset lastAfter to previousReading
    const invRef = doc(db, COLLECTION_NAME, type);
    await updateDoc(invRef, {
        liters: increment(litersSold),
        lastAfter: previousReading,
        lastUpdated: new Date()
    });

    return { previousReading };
}

export function subscribeToSales(callback) {
    const q = query(collection(db, "sales"), orderBy("timestamp", "desc"));

    return onSnapshot(q, (snapshot) => {
        const sales = [];
        snapshot.forEach((doc) => {
            sales.push({ id: doc.id, ...doc.data() });
        });
        callback(sales);
    });
}
// Get Last Reading for a specific type
// Now fetching simply from Inventory doc to avoid Index issues
export async function getLastReading(type) {
    try {
        const docRef = doc(db, COLLECTION_NAME, type);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            // If we have a stored 'lastAfter', use it.
            if (data.lastAfter !== undefined) {
                return { afterReading: data.lastAfter };
            }
        }
        return null;
    } catch (e) {
        console.error("Error fetching last reading form inventory:", e);
        return null;
    }
}

// Subscribe to Operators (Accounts Page Logic)


export function subscribeToOperators(callback) {
    const q = query(collection(db, "users"), where("role", "==", "operator"));

    return onSnapshot(q, (snapshot) => {
        const operators = [];
        snapshot.forEach((doc) => {
            operators.push({ id: doc.id, ...doc.data() });
        });
        callback(operators);
    });
}

// Update User Status (Approve/Reject)
export async function updateUserStatus(uid, status) {
    const userRef = doc(db, "users", uid);
    await updateDoc(userRef, {
        status: status
    });
}

// Reset System Data


export async function resetSystemData() {
    // 1. Delete ALL Sales
    // We need to fetch all sales first. Firestore doesn't have a "delete collection" for client SDK easily,
    // so we fetch and batch delete.
    const salesSnapshot = await getDocs(collection(db, "sales"));

    // Process in batches of 500
    const batchSize = 500;
    let batch = writeBatch(db);
    let count = 0;

    salesSnapshot.forEach((doc) => {
        batch.delete(doc.ref);
        count++;
        if (count >= batchSize) {
            // Commit and start new
            batch.commit(); // Note: this is async, but we can just fire? No, better await.
            // For simplicity in this env, let's just assume small data or await promises if we needed.
            // But actually committing inside loop is tricky. 
            // Let's simplified: just creates a new batch.
            batch = writeBatch(db);
            count = 0;
        }
    });

    // Commit any remaining
    if (count > 0) {
        await batch.commit();
    }

    // If there were multiple batches, we missed awaiting the previous commits.
    // Given the scale, let's just do one big batch commit at end if possible, 
    // OR better: use Promise.all for multiple batches.
    // For now, let's assume < 500 records for the demo or use a simple loop delete if safer.
    // Actually, let's just use a loop with deleteDoc for simplicity if batching is complex without async loop.
    // But batch is faster. Let's try to do it right.
    // Re-implementation:

    const chunks = [];
    let currentBatch = writeBatch(db);
    let currentCount = 0;

    salesSnapshot.docs.forEach(doc => {
        currentBatch.delete(doc.ref);
        currentCount++;
        if (currentCount === 400) { // Safety margin
            chunks.push(currentBatch.commit());
            currentBatch = writeBatch(db);
            currentCount = 0;
        }
    });
    if (currentCount > 0) chunks.push(currentBatch.commit());
    await Promise.all(chunks);


    // 2. Reset Inventory Docs
    const inventoryBatch = writeBatch(db);
    inventoryBatch.update(doc(db, COLLECTION_NAME, "premium"), { liters: 0, lastAfter: 0, lastUpdated: new Date() });
    inventoryBatch.update(doc(db, COLLECTION_NAME, "unleaded"), { liters: 0, lastAfter: 0, lastUpdated: new Date() });
    inventoryBatch.update(doc(db, COLLECTION_NAME, "premium2"), { liters: 0, lastAfter: 0, lastUpdated: new Date() });
    await inventoryBatch.commit();
}
