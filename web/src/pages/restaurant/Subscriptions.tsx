import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Badge } from "../../components/ui/Badge";
import { Clock, Play } from "lucide-react";

export default function Subscriptions() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">My Subscriptions</h1>
          <p className="text-sm text-slate-500 mt-1">Manage your automated recurring deliveries.</p>
        </div>
        <Button className="bg-primary text-white">New Subscription</Button>
      </div>

      <div className="grid gap-6">
        <Card className="border-slate-100 shadow-sm">
           <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
              <div>
                 <CardTitle className="text-lg font-semibold text-slate-800">Daily Basics Bundle</CardTitle>
                 <div className="text-sm text-slate-500 mt-1 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Delivers every day at 8:00 AM
                 </div>
              </div>
              <Badge className="bg-green-100 text-green-700">Active</Badge>
           </CardHeader>
           <CardContent className="pt-4 flex justify-between items-center">
              <div>
                 <p className="text-sm font-semibold text-slate-700">Items: Tomatoes (5kg), Onions (3kg)</p>
                 <p className="text-xl font-bold text-slate-900 mt-2">$24.50 / delivery</p>
              </div>
              <div className="flex gap-3">
                 <Button variant="outline" className="text-slate-600">Pause</Button>
                 <Button variant="outline" className="text-primary hover:bg-primary/5 border-primary/20">Edit Items</Button>
              </div>
           </CardContent>
        </Card>

        <Card className="border-slate-100 shadow-sm opacity-70">
           <CardHeader className="flex flex-row items-center justify-between border-b pb-4">
              <div>
                 <CardTitle className="text-lg font-semibold text-slate-800">Weekly Peppers</CardTitle>
                 <div className="text-sm text-slate-500 mt-1 flex items-center gap-2">
                    <Clock className="w-4 h-4" /> Delivers every Monday
                 </div>
              </div>
              <Badge variant="secondary" className="bg-amber-100 text-amber-700">Paused</Badge>
           </CardHeader>
           <CardContent className="pt-4 flex justify-between items-center">
              <div>
                 <p className="text-sm font-semibold text-slate-700">Items: Green Peppers (10kg)</p>
                 <p className="text-xl font-bold text-slate-900 mt-2">$30.00 / delivery</p>
              </div>
              <div className="flex gap-3">
                 <Button variant="outline" className="text-green-600 gap-2"><Play className="w-4 h-4"/> Resume</Button>
              </div>
           </CardContent>
        </Card>
      </div>
    </div>
  );
}
