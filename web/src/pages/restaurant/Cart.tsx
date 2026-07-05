import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { CreditCard } from "lucide-react";

export default function Cart() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Your Cart</h1>
        <p className="text-sm text-slate-500 mt-1">Review your items before checkout.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-2 space-y-4">
           {/* Cart Items */}
           <Card className="border-slate-100 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                 <div className="flex items-center gap-4">
                    <div className="h-16 w-16 bg-slate-100 rounded-md overflow-hidden">
                       <img src="https://images.unsplash.com/photo-1592924357228-91a4daadcfea?w=200&q=80" className="object-cover w-full h-full" alt="Tomatoes" />
                    </div>
                    <div>
                       <h3 className="font-semibold text-slate-800">Fresh Tomatoes</h3>
                       <p className="text-sm text-slate-500">$2.50 / kg</p>
                    </div>
                 </div>
                 <div className="flex items-center gap-4">
                    <div className="flex items-center border border-slate-200 rounded-md">
                       <button className="px-3 py-1 hover:bg-slate-50">-</button>
                       <span className="px-3 font-medium text-sm">5</span>
                       <button className="px-3 py-1 hover:bg-slate-50">+</button>
                    </div>
                    <p className="font-bold w-16 text-right">$12.50</p>
                 </div>
              </CardContent>
           </Card>
           
           <Card className="border-slate-100 shadow-sm">
              <CardContent className="p-4 flex items-center justify-between">
                 <div className="flex items-center gap-4">
                    <div className="h-16 w-16 bg-slate-100 rounded-md overflow-hidden">
                       <img src="https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?w=200&q=80" className="object-cover w-full h-full" alt="Onions" />
                    </div>
                    <div>
                       <h3 className="font-semibold text-slate-800">Red Onions</h3>
                       <p className="text-sm text-slate-500">$1.80 / kg</p>
                    </div>
                 </div>
                 <div className="flex items-center gap-4">
                    <div className="flex items-center border border-slate-200 rounded-md">
                       <button className="px-3 py-1 hover:bg-slate-50">-</button>
                       <span className="px-3 font-medium text-sm">2</span>
                       <button className="px-3 py-1 hover:bg-slate-50">+</button>
                    </div>
                    <p className="font-bold w-16 text-right">$3.60</p>
                 </div>
              </CardContent>
           </Card>
        </div>

        {/* Checkout Summary */}
        <div>
           <Card className="border-slate-100 shadow-sm sticky top-4">
              <CardHeader>
                 <CardTitle className="text-lg">Order Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 font-medium text-sm text-slate-600">
                 <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="text-slate-800">$16.10</span>
                 </div>
                 <div className="flex justify-between">
                    <span>Delivery Fee</span>
                    <span className="text-slate-800">$2.00</span>
                 </div>
                 <div className="pt-3 border-t flex justify-between font-bold text-lg text-slate-900">
                    <span>Total</span>
                    <span>$18.10</span>
                 </div>
              </CardContent>
              <CardFooter>
                 <Button className="w-full gap-2"><CreditCard className="w-4 h-4" /> Checkout with EVC Plus</Button>
              </CardFooter>
           </Card>
        </div>
      </div>
    </div>
  );
}
