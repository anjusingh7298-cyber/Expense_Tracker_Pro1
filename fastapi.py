# main.py
import os
from fastapi import FastAPI, HTTPException, Query, status, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware # Import CORS Middleware
from pydantic import BaseModel, Field # For data validation
from typing import List, Optional, Dict
from datetime import datetime

# --- Pydantic Models for Data Validation ---

# Optional: Add custom validation, e.g., amount must be positive
class ExpenseBase(BaseModel):
    amount: float = Field(gt=0, description="The amount of the expense, must be positive")
    category: str
    date: str # Keep as string YYYY-MM-DD for simplicity matching input/storage
    note: Optional[str] = None

    # Pydantic validator for date format (optional but good)
    # @validator('date')
    # def date_must_be_isoformat(cls, v):
    #     try:
    #         datetime.strptime(v, '%Y-%m-%d')
    #         return v
    #     except ValueError:
    #         raise ValueError('Date must be in YYYY-MM-DD format')
    # --> Note: Using built-in validation via 'date' type from Pydantic is often cleaner
    # --> But sticking to string here to match existing JS/storage format easily.

class ExpenseCreate(ExpenseBase):
    # Inherits fields from ExpenseBase
    pass

class Expense(ExpenseBase):
    id: int
    # Allows FastAPI to work with our dictionary objects
    class Config:
        orm_mode = True # Changed to from_attributes=True in Pydantic v2+
        # If using Pydantic v2: from_attributes = True

# --- Initialize FastAPI App ---
app = FastAPI(title="Expense Tracker API")

# --- CORS (Cross-Origin Resource Sharing) ---
# Allows your frontend (served potentially on a different port/domain)
# to communicate with the backend API.
# Adjust origins as needed for production. "*" is permissive for development.
origins = ["*"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,       # List of allowed origins
    allow_credentials=True,      # Allow cookies
    allow_methods=["*"],         # Allow all methods (GET, POST, DELETE, etc.)
    allow_headers=["*"],         # Allow all headers
)


# --- In-Memory Data Store (Same as Flask example) ---
# !! WARNING: Data is lost when the server restarts. Use a database for persistence.
expenses_db: Dict[int, Dict] = {} # Using type hint for clarity
next_id: int = 1

# Example initial data (optional)
# expenses_db = {
#     1: {'id': 1, 'amount': 50.00, 'category': 'Food & Drink', 'date': '2023-10-26', 'note': 'Lunch'},
#     2: {'id': 2, 'amount': 120.50, 'category': 'Shopping', 'date': '2023-10-25', 'note': 'New shoes'},
#     3: {'id': 3, 'amount': 15.00, 'category': 'Transportation', 'date': '2023-11-01', 'note': 'Bus fare'}
# }
# next_id = 4


# --- Helper Function ---
def sort_expenses(expense_list: List[Dict]) -> List[Dict]:
    """Sorts expenses by date, newest first."""
    # Using lambda with error handling for potentially invalid dates during development
    def get_date_key(item):
        try:
            return datetime.strptime(item['date'], '%Y-%m-%d')
        except (ValueError, TypeError):
            # Handle cases where date might be missing or invalid - place them at the end
            return datetime.min

    return sorted(expense_list, key=get_date_key, reverse=True)

# --- API Endpoints ---

@app.get("/api/expenses", response_model=List[Expense])
async def get_expenses(
    category: Optional[str] = Query(None, description="Filter by category name ('all' means no filter)"),
    month: Optional[str] = Query(None, regex=r"^\d{4}-\d{2}$", description="Filter by month in 'YYYY-MM' format") # Added regex validation
):
    """
    Gets all expenses, applying optional filters for category and month.
    """
    print(f"GET /api/expenses - Category Filter: {category}, Month Filter: {month}") # Debugging

    filtered_expenses = list(expenses_db.values()) # Start with all expenses

    # Apply category filter
    if category and category.lower() != 'all':
        filtered_expenses = [exp for exp in filtered_expenses if exp['category'] == category]

    # Apply month filter
    if month:
        # Regex in Query already provides basic format validation
        filtered_expenses = [exp for exp in filtered_expenses if 'date' in exp and exp['date'] and exp['date'].startswith(month)]

    # Sort results
    sorted_filtered_expenses = sort_expenses(filtered_expenses)

    # print(f"Returning {len(sorted_filtered_expenses)} expenses.") # Debugging
    return sorted_filtered_expenses

@app.post("/api/expenses", response_model=Expense, status_code=status.HTTP_201_CREATED)
async def add_expense(expense_in: ExpenseCreate):
    """
    Adds a new expense. Data validation is handled by Pydantic.
    """
    global next_id
    print(f"POST /api/expenses - Received data: {expense_in}") # Debugging

    # Validate date format strictly here if not done in Pydantic model
    try:
        datetime.strptime(expense_in.date, '%Y-%m-%d')
    except ValueError:
         raise HTTPException(
             status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, # Use 422 for validation errors
             detail="Invalid date format. Use YYYY-MM-DD."
        )

    new_expense_data = expense_in.model_dump() # Use model_dump() in Pydantic v2+ (dict() in v1)
    new_expense_data['id'] = next_id
    expenses_db[next_id] = new_expense_data
    next_id += 1

    print(f"Added expense: {new_expense_data}") # Debugging
    return new_expense_data # Return the full expense object including ID


@app.delete("/api/expenses/{expense_id}", status_code=status.HTTP_200_OK)
async def delete_expense(expense_id: int):
    """
    Deletes an expense by its ID.
    """
    print(f"DELETE /api/expenses/{expense_id}") # Debugging

    if expense_id in expenses_db:
        deleted_expense = expenses_db.pop(expense_id) # Remove and get the item
        print(f"Deleted expense: {deleted_expense}") # Debugging
        # Return a confirmation message (matches your Flask example)
        return {"message": f"Expense with id {expense_id} deleted"}
        # Alternative: Return No Content (more RESTful standard for DELETE)
        # return Response(status_code=status.HTTP_204_NO_CONTENT)
    else:
        print(f"Expense with ID {expense_id} not found for deletion.") # Debugging
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense with id {expense_id} not found"
        )

# --- Serve Static Files (HTML, CSS, JS) ---

# Mount the directory containing static files.
# "." means the current directory where main.py is located.
# html=True allows serving index.html for the root path "/" if no other route matches.
# IMPORTANT: This mount should usually come *after* your API routes.
app.mount("/", StaticFiles(directory=".", html=True), name="static")

# Optional: Explicit route for root if StaticFiles with html=True doesn't work as expected
# @app.get("/", include_in_schema=False)
# async def read_index():
#     return FileResponse('index.html')

# --- Run the App (using Uvicorn) ---
if __name__ == "__main__":
    import uvicorn
    # host="0.0.0.0" makes it accessible on your network
    # reload=True automatically restarts the server when code changes (for development)
    # port=5000 matches your Flask setup
    uvicorn.run("main:app", host="0.0.0.0", port=5000, reload=True)
