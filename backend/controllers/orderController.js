const Order = require("../models/order");
console.log("Order =", Order);
console.log("Type =", typeof Order);
console.log("Create =", Order.create);
console.log("Find =", Order.find);
const Cart = require("../models/cartModel");
const { ObjectId } = require("mongodb");
const ErrorHandler = require("../utils/errorHandler");
const catchAsyncErrors = require("../middlewares/catchAsyncErrors");
const dotenv = require("dotenv");


// setting up config file
dotenv.config({ path: "./config/config.env" });


const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);



// Create a new order => /api/v1/eats/orders/new

exports.newOrder = catchAsyncErrors(async (req, res, next) => {


  console.log("========== NEW ORDER ==========");


  const { session_id } = req.body;


  console.log("SESSION ID:", session_id);



  // Retrieve Stripe session

  const session = await stripe.checkout.sessions.retrieve(session_id, {
    expand:["customer"]
  });



  console.log("PAYMENT STATUS:", session.payment_status);



  if(session.payment_status !== "paid"){

    return next(
      new ErrorHandler("Payment not completed",400)
    );

  }




  // Get Cart

  const cart = await Cart.findOne({
    user:req.user._id
  })
  .populate({
    path:"items.foodItem",
    select:"name price images"
  })
  .populate({
    path:"restaurant",
    select:"name"
  });



  console.log("CART:",cart);



  if(!cart){

    return next(
      new ErrorHandler("Cart not found",404)
    );

  }




  // Delivery information


  const shippingAddress =
      session.shipping_details?.address ||
      session.customer_details?.address ||
      {};



  const deliveryInfo = {

    address:
      `${shippingAddress.line1 || ""} ${shippingAddress.line2 || ""}`.trim(),


    city:
      shippingAddress.city || "Bangalore",


    phoneNo:
      session.customer_details?.phone || "9999999999",


    postalCode:
      shippingAddress.postal_code || "560001",


    country:
      shippingAddress.country || "India"

  };




  // Convert cart items to order items


  const orderItems = cart.items.map(item => {


    return {


      name:item.foodItem.name,


      quantity:item.quantity,


      image:
      item.foodItem.images &&
      item.foodItem.images.length > 0
      ? item.foodItem.images[0].url
      : "no-image",



      price:item.foodItem.price,



      fooditem:item.foodItem._id


    };


  });



  console.log("ORDER ITEMS:",orderItems);





  // Payment information


  const paymentInfo = {


    id:session.payment_intent,


    status:session.payment_status


  };





  // Create Order


  try {
  const order = await Order.create({
    deliveryInfo,
    restaurant: cart.restaurant._id,
    user: req.user._id,
    orderItems,
    paymentInfo,
    paidAt: Date.now(),
    itemsPrice: session.amount_subtotal / 100,
    taxPrice: 0,
    deliveryCharge: session.shipping_cost
      ? session.shipping_cost.amount_total / 100
      : 0,
    finalTotal: session.amount_total / 100,
    orderStatus: "Processing",
  });

  console.log("ORDER CREATED:", order);

  await Cart.findOneAndDelete({
    user: req.user._id,
  });

  return res.status(201).json({
    success: true,
    order,
  });
} catch (err) {
  console.error("========= ORDER CREATE ERROR =========");
  console.error(err);
  console.error(err.stack);

  return next(err);
}



  // Clear cart after order saved


  await Cart.findOneAndDelete({

    user:req.user._id

  });





  res.status(201).json({

    success:true,

    order

  });



});








// Get single order => /api/v1/orders/:id


exports.getSingleOrder = catchAsyncErrors(async(req,res,next)=>{


  const order = await Order.findById(req.params.id)

  .populate("user","name email")

  .populate("restaurant")

  .populate("orderItems.fooditem")

  .exec();



  if(!order){

    return next(
      new ErrorHandler("No Order found with this ID",404)
    );

  }



  res.status(200).json({

    success:true,

    order

  });



});







// Get logged in user orders => /api/v1/orders/me/myOrders


exports.myOrders = catchAsyncErrors(async(req,res,next)=>{


  const userId = new ObjectId(req.user.id);



  const orders = await Order.find({

    user:userId

  })

  .populate("restaurant")

  .populate("orderItems.fooditem")

  .sort({

    createdAt:-1

  });



  res.status(200).json({

    success:true,

    orders

  });



});








// Get all orders ADMIN


exports.allOrders = catchAsyncErrors(async(req,res,next)=>{


  const orders = await Order.find();



  let totalAmount = 0;



  orders.forEach(order=>{


    totalAmount += order.finalTotal;


  });



  res.status(200).json({


    success:true,


    totalAmount,


    orders


  });



});