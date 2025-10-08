// script.js

document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const expenseForm = document.getElementById('expense-form');
    const amountInput = document.getElementById('amount');
    const categoryInput = document.getElementById('category');
    const dateInput = document.getElementById('date');
    const noteInput = document.getElementById('note');
    const expenseList = document.getElementById('expense-list'); // tbody
    const totalExpensesSpan = document.getElementById('total-expenses');
    const filterCategoryInput = document.getElementById('filter-category');
    const filterDateInput = document.getElementById('filter-date');
    const clearDateFilterButton = document.getElementById('clear-date-filter');
    const noExpensesMessage = document.getElementById('no-expenses');
    const tableContainer = document.querySelector('.table-container');

    // --- State ---
    let allExpenses = []; // Holds all expense objects

    // --- Functions ---

    /**
     * Loads expenses from localStorage on page load.
     */
    function loadExpenses() {
        const storedExpenses = localStorage.getItem('expenses');
        if (storedExpenses) {
            try {
                allExpenses = JSON.parse(storedExpenses);
                // Ensure date objects are handled correctly if needed elsewhere,
                // but for display/filtering, strings are often fine.
            } catch (error) {
                console.error("Error parsing expenses from localStorage:", error);
                allExpenses = []; // Reset if data is corrupted
            }
        }
        filterAndDisplayExpenses(); // Initial display (potentially filtered)
    }

    /**
     * Saves the current `allExpenses` array to localStorage.
     */
    function saveExpenses() {
        localStorage.setItem('expenses', JSON.stringify(allExpenses));
    }

    /**
     * Formats a number as currency (e.g., 50 -> 50.00).
     * @param {number} amount - The numeric amount.
     * @returns {string} - Formatted currency string.
     */
    function formatCurrency(amount) {
        return parseFloat(amount).toFixed(2);
    }

    /**
     * Formats a date string (YYYY-MM-DD) for display.
     * @param {string} dateString - The date string (e.g., "2023-10-27").
     * @returns {string} - Formatted date string (e.g., "Oct 27, 2023").
     */
    function formatDateForDisplay(dateString) {
        if (!dateString) return '';
        const date = new Date(dateString + 'T00:00:00'); // Avoid timezone issues by setting time
        return date.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    }

    /**
     * Renders a list of expenses to the table.
     * @param {Array} expensesToDisplay - The array of expense objects to display.
     */
    function displayExpenses(expensesToDisplay) {
        expenseList.innerHTML = ''; // Clear existing rows
        let currentTotal = 0;

        if (expensesToDisplay.length === 0) {
            noExpensesMessage.classList.remove('hidden');
            tableContainer.classList.add('hidden'); // Hide table container too
            totalExpensesSpan.textContent = '0.00';
            return; // Nothing more to do
        }

        noExpensesMessage.classList.add('hidden');
        tableContainer.classList.remove('hidden');

        // Sort expenses by date, newest first (optional, but common)
        expensesToDisplay.sort((a, b) => new Date(b.date) - new Date(a.date));

        expensesToDisplay.forEach(expense => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${formatDateForDisplay(expense.date)}</td>
                <td>${expense.category}</td>
                <td>${formatCurrency(expense.amount)}</td>
                <td>${expense.note || '---'}</td>
                <td>
                    <button class="btn btn-danger btn-small" data-id="${expense.id}">Delete</button>
                </td>
            `;
            expenseList.appendChild(row);
            currentTotal += parseFloat(expense.amount);
        });

        totalExpensesSpan.textContent = formatCurrency(currentTotal);
    }

    /**
     * Filters the `allExpenses` array based on current filter selections
     * and then calls `displayExpenses` to update the UI.
     */
    function filterAndDisplayExpenses() {
        const selectedCategory = filterCategoryInput.value;
        const selectedMonth = filterDateInput.value; // YYYY-MM format

        let filteredExpenses = allExpenses;

        // Filter by category
        if (selectedCategory !== 'all') {
            filteredExpenses = filteredExpenses.filter(expense => expense.category === selectedCategory);
        }

        // Filter by month (if a month is selected)
        if (selectedMonth) {
            filteredExpenses = filteredExpenses.filter(expense => {
                // Check if the expense date starts with the selected YYYY-MM
                return expense.date.startsWith(selectedMonth);
            });
        }

        displayExpenses(filteredExpenses);
    }

    /**
     * Handles the form submission to add a new expense.
     * @param {Event} event - The form submission event.
     */
    function handleAddExpense(event) {
        event.preventDefault(); // Prevent page reload

        const amount = amountInput.value;
        const category = categoryInput.value;
        const date = dateInput.value;
        const note = noteInput.value.trim();

        // Basic validation (HTML 'required' does most of this)
        if (!amount || !category || !date) {
            alert('Please fill in Amount, Category, and Date.');
            return;
        }

        const newExpense = {
            id: Date.now(), // Simple unique ID using timestamp
            amount: parseFloat(amount),
            category: category,
            date: date,
            note: note
        };

        allExpenses.push(newExpense);
        saveExpenses();
        filterAndDisplayExpenses(); // Re-filter and display to include the new one
        clearForm();
    }

    /**
     * Clears the input fields in the add expense form.
     */
    function clearForm() {
        // expenseForm.reset(); // This also resets the select menu, might not be desired
        amountInput.value = '';
        categoryInput.value = ''; // Reset category dropdown to default prompt
        dateInput.value = '';
        noteInput.value = '';
        amountInput.focus(); // Focus back on the amount field
    }

    /**
     * Handles clicks within the expense list (specifically for delete buttons).
     * @param {Event} event - The click event.
     */
    function handleListClick(event) {
        // Use event delegation to catch clicks on delete buttons
        const deleteButton = event.target.closest('.btn-danger');
        if (deleteButton) {
            const expenseId = parseInt(deleteButton.dataset.id, 10); // Get ID from data attribute
            if (!isNaN(expenseId)) {
                deleteExpense(expenseId);
            }
        }
    }

    /**
     * Deletes an expense by its ID.
     * @param {number} id - The ID of the expense to delete.
     */
    function deleteExpense(id) {
        // Confirm before deleting (optional but good practice)
        if (confirm('Are you sure you want to delete this expense?')) {
            allExpenses = allExpenses.filter(expense => expense.id !== id);
            saveExpenses();
            filterAndDisplayExpenses(); // Re-filter and display after deletion
        }
    }

    /**
     * Clears the date filter input and re-filters.
     */
    function clearDateFilter() {
        filterDateInput.value = ''; // Clear the input
        filterAndDisplayExpenses(); // Re-apply filters (which now excludes date)
    }


    // --- Event Listeners ---
    expenseForm.addEventListener('submit', handleAddExpense);
    expenseList.addEventListener('click', handleListClick); // Event delegation for delete
    filterCategoryInput.addEventListener('change', filterAndDisplayExpenses);
    filterDateInput.addEventListener('change', filterAndDisplayExpenses);
    clearDateFilterButton.addEventListener('click', clearDateFilter);


    // --- Initial Load ---
    loadExpenses(); // Load data from storage and display initially

}); // End DOMContentLoaded
