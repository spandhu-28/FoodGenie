const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
  deliveryInfo: {
    address: {
      type: String,
      required: true,
    },
    city: {
      type: String,
      required: true,
    },
    phoneNo: {
      type: String,
      required: true,
    },
    postalCode: {
      type: String,
      required: true,
    },
    country: {
      type: String,
      required: true,
    },
  },

  restaurant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Restaurant",
  },

  user: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: "User",
  },

  orderItems: [
    {
      name: {
        type: String,
        required: true,
      },
      quantity: {
        type: Number,
        required: true,
      },
      image: {
        type: String,
        required: true,
      },
      price: {
        type: Number,
        required: true,
      },
      fooditem: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        ref: "FoodItem",
      },
    },
  ],

  paymentInfo: {
    id: {
      type: String,
    },
    status: {
      type: String,
    },
  },

  paidAt: {
    type: Date,
  },

  itemsPrice: {
    type: Number,
    required: true,
    default: 0,
  },

  taxPrice: {
    type: Number,
    default: 0,
  },

  deliveryCharge: {
    type: Number,
    default: 0,
  },

  finalTotal: {
    type: Number,
    required: true,
    default: 0,
  },

  orderStatus: {
    type: String,
    required: true,
    default: "Processing",
  },

  deliveredAt: {
    type: Date,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

// ============================
// PRE SAVE MIDDLEWARE
// ============================

orderSchema.pre("save", async function (next) {
  try {
    console.log("========== PRE SAVE START ==========");

    for (const orderItem of this.orderItems) {
      console.log("Checking Item:", orderItem.fooditem);

      const foodItem = await mongoose
        .model("FoodItem")
        .findById(orderItem.fooditem);

      if (!foodItem) {
        return next(new Error("Food item not found."));
      }

      console.log(
        `Stock Available: ${foodItem.stock} | Ordered: ${orderItem.quantity}`
      );

      if (foodItem.stock < orderItem.quantity) {
  return next(
    new Error(`Insufficient stock for "${orderItem.name}".`)
  );
}

// Update only the stock without validating the whole document
await mongoose.model("FoodItem").findByIdAndUpdate(
  orderItem.fooditem,
  {
    $inc: {
      stock: -orderItem.quantity,
    },
  },
  {
    runValidators: false,
  }
);

      console.log(
        `Updated Stock for ${foodItem.name}: ${foodItem.stock}`
      );
    }

    console.log("========== PRE SAVE SUCCESS ==========");

    next();
  } catch (err) {
    console.error("========== PRE SAVE ERROR ==========");
    console.error(err);
    next(err);
  }
});

// ============================
// EXPORT MODEL
// ============================

module.exports = mongoose.model("Order", orderSchema);