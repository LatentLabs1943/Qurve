import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import api from '@/lib/axios';

export default function CustomerMenu() {
    const { slug, tableToken } = useParams();
    const [restaurant, setRestaurant] = useState<any>(null);
    const [categories, setCategories] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [cart, setCart] = useState<any[]>([]);
    
    useEffect(() => {
        const fetchMenu = async () => {
            try {
                const res = await api.get(`/r/${slug}/${tableToken}`);
                setRestaurant(res.data.restaurant);
                setCategories(res.data.categories);
            } catch (err) {
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchMenu();
    }, [slug, tableToken]);
    
    const addToCart = (item: any) => {
        setCart(prev => [...prev, item]);
    };
    
    if (loading) return <div className="p-8 text-center text-white">Loading Menu...</div>;
    
    return (
        <div className="p-6 bg-zinc-900 text-white min-h-screen">
            <h1 className="text-2xl font-bold">{restaurant?.name}</h1>
            <div className="mt-4 space-y-6">
                {categories.map((cat: any) => (
                    <div key={cat.id}>
                        <h2 className="text-xl font-semibold border-b border-zinc-700 pb-1">{cat.name}</h2>
                        <div className="mt-2 space-y-2">
                            {cat.items?.map((item: any) => (
                                <div key={item.id} className="flex justify-between p-2 bg-zinc-800 rounded">
                                    <span>{item.name}</span>
                                    <button onClick={() => addToCart(item)} className="bg-rose-500 px-2 py-1 rounded text-sm">Add</button>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
