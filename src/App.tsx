import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import Discover from './pages/Discover';
import Restaurant from './pages/Restaurant';
import Group from './pages/Group';
import Cart from './pages/Cart';
import Orders from './pages/Orders';
import Checkout from './pages/Checkout';
import Track from './pages/Track';
import Help from './pages/Help';
import PriceCheck from './pages/PriceCheck';
import Insights from './pages/Insights';
import Validate from './pages/Validate';
import Pilot from './pages/Pilot';
import Assistant from './pages/Assistant';
import Profile from './pages/Profile';
import Dineout from './pages/Dineout';
import Occasions from './pages/Occasions';
import CampusPass from './pages/CampusPass';
import PhotoCredits from './pages/PhotoCredits';
import Support from './pages/Support';
import Executive from './pages/Executive';
import Snap from './pages/Snap';
import FoodMap from './pages/FoodMap';
import Wrapped from './pages/Wrapped';
import Aura from './pages/Aura';
import GateRun from './pages/GateRun';
import Drop from './pages/Drop';
import Mart from './pages/Mart';
import Charts from './pages/Charts';
import Tiffin from './pages/Tiffin';
import TiffinKitchen from './pages/TiffinKitchen';
import KitchenApply from './pages/KitchenApply';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/discover" element={<Discover />} />
        <Route path="/restaurant/:id" element={<Restaurant />} />
        <Route path="/group/:id" element={<Group />} />
        <Route path="/group" element={<Group />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/track/:orderId" element={<Track />} />
        <Route path="/track" element={<Track />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/help" element={<Help />} />
        <Route path="/price-check" element={<PriceCheck />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/validate" element={<Validate />} />
        <Route path="/pilot" element={<Pilot />} />
        <Route path="/assistant" element={<Assistant />} />
        <Route path="/dineout" element={<Dineout />} />
        <Route path="/occasions" element={<Occasions />} />
        <Route path="/campus-pass" element={<CampusPass />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/photo-credits" element={<PhotoCredits />} />
        <Route path="/support" element={<Support />} />
        <Route path="/executive" element={<Executive />} />
        <Route path="/snap" element={<Snap />} />
        <Route path="/map" element={<FoodMap />} />
        <Route path="/wrapped" element={<Wrapped />} />
        <Route path="/aura" element={<Aura />} />
        <Route path="/shabaash" element={<Navigate to="/aura" replace />} />
        <Route path="/gate-run" element={<GateRun />} />
        <Route path="/drop/:id" element={<Drop />} />
        <Route path="/mart" element={<Mart />} />
        <Route path="/charts" element={<Charts />} />
        <Route path="/tiffin" element={<Tiffin />} />
        <Route path="/tiffin/:id" element={<TiffinKitchen />} />
        <Route path="/kitchen" element={<KitchenApply />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  );
}
