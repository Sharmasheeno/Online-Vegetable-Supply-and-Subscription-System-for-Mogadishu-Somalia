import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Plus, Filter } from "lucide-react";

export default function Catalog() {
  const products = [
    { name: "Fresh Tomatoes", price: "$2.50 / kg", stock: "In Stock", img: "https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=400&q=80" },
    { name: "Red Onions", price: "$1.80 / kg", stock: "In Stock", img: "https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=400&q=80" },
    { name: "Potatoes", price: "$1.20 / kg", stock: "Low Stock", img: "https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&q=80" },
    { name: "Green Peppers", price: "$3.00 / kg", stock: "In Stock", img: "https://images.unsplash.com/photo-1563514227147-6d2ff665a6a0?w=400&q=80" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Product Catalog</h1>
          <p className="text-sm text-slate-500 mt-1">Browse and request fresh produce supplies.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="gap-2"><Filter className="w-4 h-4" /> Filter</Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-3 lg:grid-cols-4">
        {products.map((p, i) => (
          <Card key={i} className="overflow-hidden border-slate-100 shadow-sm flex flex-col">
            <div className="h-40 w-full overflow-hidden bg-slate-100">
               <img src={p.img} alt={p.name} className="w-full h-full object-cover" />
            </div>
            <CardHeader className="p-4 pb-0">
              <CardTitle className="text-lg font-semibold text-slate-800">{p.name}</CardTitle>
            </CardHeader>
            <CardContent className="p-4 flex-1">
              <div className="text-xl font-bold text-slate-800">{p.price}</div>
              <div className={`text-xs mt-1 ${p.stock === 'Low Stock' ? 'text-amber-600' : 'text-green-600'}`}>
                {p.stock}
              </div>
            </CardContent>
            <CardFooter className="p-4 pt-0">
               <Button className="w-full gap-2 transition-all"><Plus className="w-4 h-4"/> Add to Cart</Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}
