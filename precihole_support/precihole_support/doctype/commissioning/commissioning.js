// Copyright (c) 2024, Precihole Sports Pvt Ltd and contributors
// For license information, please see license.txt

frappe.ui.form.on("Commissioning", {
	before_save(frm) {
        const work_done = [
            'Machine foundation done according to PMT drawing. If required',
            'Install of machine as per layout',
            'Machine leveling',
            'Check electric input as per machine name plate',
            'Check all motor direction',
            'Oil filling as recommended by PMT',
            'Drill Re-Grinding machine installation',
            'Re-Grinding machine Manual',
            'Machine Manual'
        ];
        if (!frm.doc.work_done || frm.doc.work_done.length === 0){
            work_done.forEach(function(task) {
                var child = frm.add_child("work_done");
                child.task = task;
            });
        }
        frm.refresh_field("work_done");
	},

    refresh(frm) {
        if (!frm.is_new()) {
            frm.add_custom_button(__('Training Sheet'), function () {
                frappe.new_doc('Training Sheet', {
                    commissioning: frm.doc.name,
                    customer: frm.doc.customer,
                    machine_no: frm.doc.machine_no
                });
                
            }, __('Create'));

            frm.add_custom_button(__('Customer Satisfactory Feedback'), () => {
                window.open('/customer-satisfactory-/new', '_blank');
            }, __('Create'));
        }
    }
});
